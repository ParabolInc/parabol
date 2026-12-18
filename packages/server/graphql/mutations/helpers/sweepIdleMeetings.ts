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

// processRecurrence runs every 5 minutes and checkSequential makes a slow run block every later one,
// so both phases take the same small bite and leave the remainder to the next run, which the
// predicates still match. The mark is capped for a reason beyond its own cost: giving the backlog
// its deadlines a batch at a time staggers them, so they never all come due in one run 30 days later
export const SWEEP_BATCH_SIZE = 25
const SWEEP_CONCURRENCY = 5

/**
 * Promises an end date to every meeting nobody has touched for IDLE_DAYS_TO_MARK.
 *
 * It is one statement, never a select followed by an update. A rescue sets lastActivityAt to now
 * and autoEndsAt to null, but autoEndsAt was already null, so it leaves no trace a second statement
 * could notice; re-checking lastActivityAt in the statement that writes is what closes that window.
 * The autoEndsAt IS NULL clause is the whole of the idempotency: a date already promised is never
 * recomputed, so a change to the grace period cannot move a date somebody was already told.
 *
 * A meeting whose team has nobody left never enters the machine at all. It is in no one's meeting
 * list, so there is nothing to clean up, and there would be nobody to tell about a deadline either.
 *
 * The notice is written before this returns, and a mark whose notice failed is taken back. What is
 * returned is the meetings that still carry a deadline: those whose notices were written, and those
 * with nobody left on their team to tell.
 */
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
    // the subquery only bounds the batch. Every predicate is repeated here, where the write happens,
    // because that is what Postgres re-checks when a rescue commits while this statement is blocked.
    // Ordering by team bounds, but does not remove, the splitting: a backlog drain leaves at most one
    // team straddling the batch boundary, instead of telling several of them a different count a run
    .where('id', 'in', ({selectFrom}) =>
      selectFrom('NewMeeting')
        .select('id')
        .where(isIdleAndUnmarked)
        .orderBy('teamId')
        .limit(SWEEP_BATCH_SIZE)
    )
    .where(isIdleAndUnmarked)
    .returning(['id', 'teamId', 'meetingType', 'name', 'autoEndsAt'])
    .execute()
  return notifyMarkedMeetings(
    markedMeetings.map((meeting) => ({...meeting, autoEndsAt: meeting.autoEndsAt!}))
  )
}

/**
 * The claim is the end path's only refusal, and it is also its first write, so its CONFLICT means
 * nothing was written. The row cannot say that: the claim reports both of its reasons as CONFLICT,
 * and one of them is a person having ended the meeting first, which leaves the same ended row a
 * throw after the claim would. Only the error tells them apart.
 */
const isClaimRefusal = (error: unknown) =>
  error instanceof GraphQLError && error.extensions.code === 'CONFLICT'

/**
 * Rescues a meeting the end path abandoned after claiming it.
 *
 * Called only for a throw that is not the claim's, so the claim did happen. A row ended with no
 * summary page will never match `endedAt IS NULL` again: no later run, and no human, would ever give
 * it one. So the page is created here and the meeting is still reported as ended, which is what lets
 * the notification reach the team instead of the meeting vanishing silently.
 */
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
    // the rule needs no owner, so a departed facilitator hands off to whoever is still on the team
    const sweepFacilitatorId =
      facilitatorUserId ?? (await getDefaultTeamFacilitator(teamId, dataLoader))
    if (!sweepFacilitatorId) {
      // the meeting names no facilitator and the team has nobody left to stand in for one. Dropping
      // it out of the machine promises nothing: it only re-enters if the team is revived, and then
      // its clock resumes. A meeting that still names a facilitator is ended even on an emptied
      // team, which is harmless, since it is in nobody's meeting list either way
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
    // isAutoEnd suppresses what belongs to a person ending a meeting rather than to a sweep: the
    // team reset, the summary email and the chat & push notifications announcing the end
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
          // a new meeting type with no end path would otherwise be reported as ended every run
          throw new GraphQLError(`Unhandled meeting type: ${meetingType}`, {
            extensions: {code: 'INTERNAL_SERVER_ERROR'}
          })
      }
    } catch (e) {
      // a refused claim is logged at info, and leaves the meeting to whoever rescued or ended it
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

/**
 * Ends every meeting whose promised date has passed.
 *
 * The select cannot be the guard: a rescue between it and the end clears autoEndsAt, and a meeting
 * cannot be reopened. Each end claims its row with that condition carried into the atomic claim, so
 * a meeting rescued in that window claims nothing and is skipped instead of ended.
 *
 * Before this returns it tries to tell the people the ended meetings mattered to. A failure to do so
 * is logged and takes nothing back, since the meetings are already ended.
 */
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
  // A team's first summaries would race to create separate Meeting Summaries pages.
  // End one meeting at a time per team, with up to SWEEP_CONCURRENCY teams in flight.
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
