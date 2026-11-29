import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import type {TimelineEventEnum} from '../../../database/types/TimelineEvent'
import type TimelineEventCheckinComplete from '../../../database/types/TimelineEventCheckinComplete'
import type TimelineEventPokerComplete from '../../../database/types/TimelineEventPokerComplete'
import type TimelineEventRetroComplete from '../../../database/types/TimelineEventRetroComplete'
import type TimelineEventTeamHealthComplete from '../../../database/types/TimelineEventTeamHealthComplete'
import type TimelineEventTeamPromptComplete from '../../../database/types/TimelineEventTeamPromptComplete'
import getKysely from '../../../postgres/getKysely'
import {isTeamMember} from '../../../utils/authorization'
import publish from '../../../utils/publish'
import type {MutationResolvers} from '../resolverTypes'

const archiveTimelineEvent: MutationResolvers['archiveTimelineEvent'] = async (
  _source,
  {timelineEventId},
  context
) => {
  const {authToken, dataLoader, socketId: mutatorId} = context
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}

  // VALIDATION
  const timelineEvent = await dataLoader.get('timelineEvents').load(timelineEventId)
  if (!timelineEvent) {
    throw new GraphQLError('Timeline Event not found', {extensions: {code: 'NOT_FOUND'}})
  }

  const {isActive, type} = timelineEvent
  if (!isActive) {
    throw new GraphQLError('Timeline Event not found', {extensions: {code: 'NOT_FOUND'}})
  }

  const meetingTypes: TimelineEventEnum[] = [
    'actionComplete',
    'retroComplete',
    'POKER_COMPLETE',
    'TEAM_PROMPT_COMPLETE',
    'TEAM_HEALTH_COMPLETE'
  ]
  if (!meetingTypes.includes(type)) {
    throw new GraphQLError('Only meeting events can be archived', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const {teamId, meetingId} = timelineEvent as
    | TimelineEventCheckinComplete
    | TimelineEventRetroComplete
    | TimelineEventPokerComplete
    | TimelineEventTeamPromptComplete
    | TimelineEventTeamHealthComplete
  if (!isTeamMember(authToken, teamId)) {
    throw new GraphQLError('Team not found', {extensions: {code: 'NOT_FOUND'}})
  }
  if (context.resourceGrants && !(await context.resourceGrants.hasTeam(teamId))) {
    throw new GraphQLError('PAT does not grant access to this team', {
      extensions: {code: 'FORBIDDEN'}
    })
  }
  const meetingTimelineEvents = await dataLoader.get('timelineEventsByMeetingId').load(meetingId)
  const eventIds = meetingTimelineEvents.map(({id}) => id)
  const pg = getKysely()
  await pg.updateTable('TimelineEvent').set({isActive: false}).where('id', 'in', eventIds).execute()
  dataLoader.clearAll('timelineEvents')
  meetingTimelineEvents.forEach((event) => {
    const {id: timelineEventId, userId} = event
    publish(
      SubscriptionChannel.NOTIFICATION,
      userId,
      'ArchiveTimelineEventPayload',
      {timelineEventId},
      subOptions
    )
  })
  return {timelineEventId}
}

export default archiveTimelineEvent
