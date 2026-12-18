import {GraphQLError, type GraphQLResolveInfo} from 'graphql'
import {sql} from 'kysely'
import {
  AUTO_END_GRACE_DAYS,
  IDLE_DAYS_TO_MARK
} from '../../../../client/shared/meetings/idleThresholds'
import {isNotNull} from '../../../../client/utils/predicates'
import AuthToken from '../../../database/types/AuthToken'
import {getNewDataLoader} from '../../../dataloader/getNewDataLoader'
import getKysely from '../../../postgres/getKysely'
import {selectNewMeetings} from '../../../postgres/select'
import type {AnyMeeting} from '../../../postgres/types/Meeting'
import getDefaultTeamFacilitator from './getDefaultTeamFacilitator'
import logMeetingEndFailure from './logMeetingEndFailure'
import safeEndCheckIn from './safeEndCheckIn'
import safeEndRetrospective from './safeEndRetrospective'
import safeEndSprintPoker from './safeEndSprintPoker'
import safeEndTeamHealth from './safeEndTeamHealth'
import safeEndTeamPrompt from './safeEndTeamPrompt'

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
  summaryPageId: number | null
}

const days = (count: number) => sql`${count}::int * interval '1 day'`

/**
 * Promises an end date to every meeting nobody has touched for IDLE_DAYS_TO_MARK.
 *
 * It is one statement, never a select followed by an update. A rescue sets lastActivityAt to now
 * and autoEndsAt to null, but autoEndsAt was already null, so it leaves no trace a second statement
 * could notice; re-checking lastActivityAt in the statement that writes is what closes that window.
 * The autoEndsAt IS NULL clause is the whole of the idempotency: a date already promised is never
 * recomputed, so a change to the grace period cannot move a date somebody was already told.
 */
export const markIdleMeetings = async (): Promise<MarkedMeeting[]> => {
  const markedMeetings = await getKysely()
    .updateTable('NewMeeting')
    .set({autoEndsAt: sql<Date>`CURRENT_TIMESTAMP + ${days(AUTO_END_GRACE_DAYS)}`})
    .where('endedAt', 'is', null)
    .where('autoEndsAt', 'is', null)
    .where('lastActivityAt', '<', sql<Date>`CURRENT_TIMESTAMP - ${days(IDLE_DAYS_TO_MARK)}`)
    .where(({eb, or}) =>
      or([
        eb('scheduledEndTime', 'is', null),
        eb('scheduledEndTime', '<', sql<Date>`CURRENT_TIMESTAMP`)
      ])
    )
    .returning(['id', 'teamId', 'meetingType', 'name', 'autoEndsAt'])
    .execute()
  return markedMeetings.map((meeting) => ({...meeting, autoEndsAt: meeting.autoEndsAt!}))
}

const endMarkedMeeting = async (
  meeting: AnyMeeting,
  info: GraphQLResolveInfo,
  mutatorId: string | undefined
): Promise<EndedMeeting | null> => {
  const {id: meetingId, teamId, meetingType, name, facilitatorUserId} = meeting
  const tags = {meetingId, meetingType}
  const dataLoader = getNewDataLoader('sweepIdleMeetings.endMarkedMeetings')
  try {
    // the rule needs no owner, so a departed facilitator hands off to whoever is still on the team
    const sweepFacilitatorId =
      facilitatorUserId ?? (await getDefaultTeamFacilitator(teamId, dataLoader))
    if (!sweepFacilitatorId) {
      throw new GraphQLError('No team member is left to auto end the meeting', {
        extensions: {code: 'INTERNAL_SERVER_ERROR'}
      })
    }
    const facilitatorTeams = await dataLoader.get('teamMembersByUserId').load(sweepFacilitatorId)
    const authToken = new AuthToken({
      sub: sweepFacilitatorId,
      tms: facilitatorTeams.map(({teamId}) => teamId),
      rol: 'impersonate'
    })
    const context = {authToken, dataLoader, ip: '127.0.0.1', socketId: mutatorId}
    const endArgs = {context, info, isSeriesEnd: false, isAutoEnd: true}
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
    }
    return {id: meetingId, teamId, meetingType, name, summaryPageId: meeting.summaryPageId}
  } catch (e) {
    // a meeting rescued between the select and the claim throws CONFLICT, which is logged at info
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
 */
export const endMarkedMeetings = async (
  info: GraphQLResolveInfo,
  mutatorId?: string
): Promise<EndedMeeting[]> => {
  const dueMeetings = await selectNewMeetings()
    .where('endedAt', 'is', null)
    .where('autoEndsAt', 'is not', null)
    .where('autoEndsAt', '<', sql<Date>`CURRENT_TIMESTAMP`)
    .execute()
  // one meeting that cannot be ended must not stop the rest of the sweep
  const endedMeetings = await Promise.all(
    dueMeetings.map((meeting) => endMarkedMeeting(meeting, info, mutatorId))
  )
  return endedMeetings.filter(isNotNull)
}
