/**
 * A sweep is one pass through idle meetings at the end of processRecurrence.
 *
 * After 60 days without activity, we mark a meeting by setting autoEndsAt to 30 days
 * from now. We then send a warning. If someone resumes work, touchMeetingActivity
 * clears the mark. Simply opening the meeting leaves the deadline in place.
 *
 * Once the deadline passes, the sweep tries to claim the meeting by setting endedAt.
 * That update checks that the meeting is still open and due to end. Only the caller
 * that claims it creates the summary and tells the team it ended.
 */
import {GraphQLError, type GraphQLResolveInfo} from 'graphql'
import {sql} from 'kysely'
import {
  AUTO_END_GRACE_DAYS,
  IDLE_DAYS_TO_MARK
} from '../../../../client/shared/meetings/idleThresholds'
import AuthToken from '../../../database/types/AuthToken'
import {getNewDataLoader} from '../../../dataloader/getNewDataLoader'
import getKysely from '../../../postgres/getKysely'
import {selectNewMeetings} from '../../../postgres/select'
import type {AnyMeeting} from '../../../postgres/types/Meeting'
import {Logger} from '../../../utils/Logger'
import logError from '../../../utils/logError'
import type {InternalContext} from '../../graphql'
import {isAutoEndDue} from './claimMeetingEnd'
import getDefaultTeamFacilitator from './getDefaultTeamFacilitator'
import logMeetingEndFailure from './logMeetingEndFailure'
import notifyEndedMeetings from './notifyEndedMeetings'
import notifyMarkedMeetings from './notifyMarkedMeetings'
import safeEndCheckIn from './safeEndCheckIn'
import safeEndRetrospective from './safeEndRetrospective'
import safeEndSprintPoker from './safeEndSprintPoker'
import safeEndTeamHealth from './safeEndTeamHealth'
import safeEndTeamPrompt from './safeEndTeamPrompt'
import {publishSummaryPage} from './summaryPage/publishSummaryPage'

export interface MarkedMeeting {
  id: string
  teamId: string
  meetingType: AnyMeeting['meetingType']
  name: string
  autoEndsAt: Date
}

export interface EndedMeeting {
  id: string
  teamId: string
  meetingType: AnyMeeting['meetingType']
  name: string
  lastActivityAt: Date
  summaryPageId: number | null
}

const days = (count: number) => sql`${count}::int * interval '1 day'`

// If processRecurrence runs too long, the next run gets skipped. Small batches
// keep each pass short and spread out the deadlines when we have a backlog.
export const SWEEP_BATCH_SIZE = 25
const SWEEP_CONCURRENCY = 5

// Leave existing deadlines alone, even if the grace period has changed.
// Skip teams with no members because there's nobody to warn.
export const markIdleMeetings = async (): Promise<MarkedMeeting[]> => {
  const isIdleAndUnmarked = sql<boolean>`
    "endedAt" IS NULL
    AND "autoEndsAt" IS NULL
    AND "lastActivityAt" < CURRENT_TIMESTAMP - ${days(IDLE_DAYS_TO_MARK)}
    AND ("scheduledEndTime" IS NULL OR "scheduledEndTime" < CURRENT_TIMESTAMP)
    AND EXISTS (
      SELECT 1 FROM "TeamMember"
      WHERE "TeamMember"."teamId" = "NewMeeting"."teamId" AND "TeamMember"."isNotRemoved"
    )
  `
  const markedMeetings = await getKysely()
    .updateTable('NewMeeting')
    .set({autoEndsAt: sql<Date>`CURRENT_TIMESTAMP + ${days(AUTO_END_GRACE_DAYS)}`})
    .where('id', 'in', ({selectFrom}) =>
      selectFrom('NewMeeting')
        .select('id')
        .where(isIdleAndUnmarked)
        // Group meetings by team so fewer people get separate warnings across batches.
        .orderBy('teamId')
        .limit(SWEEP_BATCH_SIZE)
    )
    // Postgres rechecks this condition after waiting for a row lock. Without it,
    // we could mark a meeting that someone just updated.
    .where(isIdleAndUnmarked)
    .returning(['id', 'teamId', 'meetingType', 'name', 'autoEndsAt'])
    .execute()
  return notifyMarkedMeetings(
    markedMeetings.map((meeting) => ({...meeting, autoEndsAt: meeting.autoEndsAt!}))
  )
}

// A conflict means the sweep never claimed the meeting. Checking endedAt alone
// can't tell us whether someone else ended it or our own attempt failed halfway.
const isClaimRefusal = (error: unknown) =>
  error instanceof GraphQLError && error.extensions.code === 'CONFLICT'

// Once endedAt is set, future sweeps skip this meeting. If we failed after claiming
// it, try to create any missing summary now and still include it in the end notice.
const finalizeClaimedMeeting = async (
  meeting: AnyMeeting,
  context: InternalContext,
  info: GraphQLResolveInfo
): Promise<EndedMeeting | null> => {
  const {id: meetingId, teamId, meetingType, name, lastActivityAt} = meeting
  const claimedMeeting = await getKysely()
    .selectFrom('NewMeeting')
    .select(['endedAt', 'summaryPageId'])
    .where('id', '=', meetingId)
    .executeTakeFirst()
  if (!claimedMeeting?.endedAt) return null
  const page =
    claimedMeeting.summaryPageId === null
      ? await publishSummaryPage(meetingId, context, info, {
          lastActivityAt,
          isSeriesEnd: false
        }).catch((e) => {
          logError(e instanceof Error ? e : new Error(`publishSummaryPage failed: ${e}`), {
            tags: {meetingId, op: 'publishSummaryPage'}
          })
          return null
        })
      : null
  return {
    id: meetingId,
    teamId,
    meetingType,
    name,
    lastActivityAt,
    summaryPageId: claimedMeeting.summaryPageId ?? page?.id ?? null
  }
}

const endMarkedMeeting = async (
  meeting: AnyMeeting,
  info: GraphQLResolveInfo,
  mutatorId: string | undefined
): Promise<EndedMeeting | null> => {
  const {id: meetingId, teamId, meetingType, name, lastActivityAt, facilitatorUserId} = meeting
  const tags = {meetingId, meetingType}
  const dataLoader = getNewDataLoader('sweepIdleMeetings.endMarkedMeetings')
  try {
    // The summary needs an author. If the meeting has no facilitator, use the team's default.
    const sweepFacilitatorId =
      facilitatorUserId ?? (await getDefaultTeamFacilitator(teamId, dataLoader))
    if (!sweepFacilitatorId) {
      // Nobody can author the summary. Clear the deadline so anyone who rejoins
      // gets a full warning period before the meeting ends.
      await getKysely()
        .updateTable('NewMeeting')
        .set({autoEndsAt: null})
        .where('id', '=', meetingId)
        .where('endedAt', 'is', null)
        .execute()
      Logger.info('Left an idle meeting open, its team has no members', {tags})
      return null
    }
    const facilitatorTeams = await dataLoader.get('teamMembersByUserId').load(sweepFacilitatorId)
    const authToken = new AuthToken({
      sub: sweepFacilitatorId,
      tms: facilitatorTeams.map(({teamId}) => teamId),
      rol: 'impersonate'
    })
    const context = {authToken, dataLoader, ip: '127.0.0.1', socketId: mutatorId}
    // Skip the usual task and agenda reset, summary email, chat messages and push notifications.
    const endArgs = {context, info, isSeriesEnd: false, isAutoEnd: true}
    try {
      switch (meeting.meetingType) {
        case 'action':
          await safeEndCheckIn({...endArgs, meeting})
          break
        case 'poker':
          await safeEndSprintPoker({...endArgs, meeting})
          break
        case 'retrospective':
          await safeEndRetrospective({...endArgs, meeting})
          break
        case 'teamHealth':
          await safeEndTeamHealth({...endArgs, meeting})
          break
        case 'teamPrompt':
          await safeEndTeamPrompt({...endArgs, meeting})
          break
        default:
          throw new GraphQLError(`Unhandled meeting type: ${meetingType}`, {
            extensions: {code: 'INTERNAL_SERVER_ERROR'}
          })
      }
    } catch (e) {
      logMeetingEndFailure(e, {tags})
      if (isClaimRefusal(e)) return null
      return await finalizeClaimedMeeting(meeting, context, info)
    }
    return {
      id: meetingId,
      teamId,
      meetingType,
      name,
      lastActivityAt,
      summaryPageId: meeting.summaryPageId
    }
  } catch (e) {
    logMeetingEndFailure(e, {tags})
    return null
  } finally {
    dataLoader.dispose()
  }
}

// Each safeEnd helper checks the deadline again when it claims the meeting.
// A failed notification can't undo an end, so we report every meeting we ended.
export const endMarkedMeetings = async (
  info: GraphQLResolveInfo,
  mutatorId?: string
): Promise<EndedMeeting[]> => {
  const dueMeetings = await selectNewMeetings()
    .where('endedAt', 'is', null)
    .where(isAutoEndDue)
    .orderBy('autoEndsAt')
    .limit(SWEEP_BATCH_SIZE)
    .execute()
  const endedMeetings: EndedMeeting[] = []
  // Process teams in parallel, but end one meeting at a time for each team.
  // Otherwise two meetings could each create the team's first Meeting Summaries page.
  const meetingsByTeam = [...Map.groupBy(dueMeetings, ({teamId}) => teamId).values()]
  for (let index = 0; index < meetingsByTeam.length; index += SWEEP_CONCURRENCY) {
    const batch = meetingsByTeam.slice(index, index + SWEEP_CONCURRENCY)
    await Promise.all(
      batch.map(async (teamMeetings) => {
        for (const meeting of teamMeetings) {
          const endedMeeting = await endMarkedMeeting(meeting, info, mutatorId)
          if (endedMeeting) endedMeetings.push(endedMeeting)
        }
      })
    )
  }
  await notifyEndedMeetings(endedMeetings)
  return endedMeetings
}
