import type {Timelineeventenum} from '../../../postgres/types/pg'
import {getUserId} from '../../../utils/authorization'
import type {UserResolvers} from '../resolverTypes'
import {HISTORY_MEETING_EVENT_TYPES} from './history'

const historyMeetingEventTypes: readonly Timelineeventenum[] = HISTORY_MEETING_EVENT_TYPES

export const historyTimelineEvent: NonNullable<UserResolvers['timelineEvent']> = async (
  _source,
  {id},
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)
  const [timelineEvent, teamMembers] = await Promise.all([
    dataLoader.get('timelineEvents').load(id),
    dataLoader.get('teamMembersByUserId').load(viewerId)
  ])
  if (!timelineEvent) return null
  const {userId, type, isActive, teamId} = timelineEvent
  if (userId !== viewerId || !isActive || !historyMeetingEventTypes.includes(type)) return null
  if (!teamId || !teamMembers.some((teamMember) => teamMember.teamId === teamId)) return null
  return timelineEvent
}
