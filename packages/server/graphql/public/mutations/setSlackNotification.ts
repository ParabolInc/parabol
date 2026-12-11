import {GraphQLError} from 'graphql'
import setNotificationWay from '../../../notifications/setNotificationWay'
import upsertTeamNotificationChannel from '../../../notifications/upsertTeamNotificationChannel'
import getKysely from '../../../postgres/getKysely'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'
import {slackNotificationEventTypeLookup} from '../types/SlackNotification'

const setSlackNotification: MutationResolvers['setSlackNotification'] = async (
  _source,
  {slackChannelId, slackNotificationEvents, teamId},
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)

  // VALIDATION
  const slackAuths = await dataLoader.get('slackAuthByUserId').load(viewerId)
  const slackAuth = slackAuths.find((auth) => auth.teamId === teamId)

  if (!slackAuth) {
    throw new GraphQLError('Slack authentication not found', {extensions: {code: 'NOT_FOUND'}})
  }
  const {slackTeamId, slackUserId} = slackAuth

  // RESOLUTION
  // sharing a topic is something a member does, with the channel they pick each time, so it has no setting
  const events = slackNotificationEvents.flatMap((event) => (event === 'TOPIC_SHARED' ? [] : event))
  for (const event of events) {
    await setNotificationWay({
      userId: viewerId,
      teamId,
      event,
      way: 'slack',
      isOn: !!slackChannelId
    })
  }
  if (slackChannelId) {
    if (events.some((event) => slackNotificationEventTypeLookup[event] === 'team')) {
      await upsertTeamNotificationChannel({
        userId: viewerId,
        teamId,
        service: 'slack',
        connectionId: slackTeamId,
        channelId: slackChannelId
      })
    }
    if (events.includes('MEETING_STAGE_TIME_LIMIT_END')) {
      await getKysely()
        .updateTable('NotificationChannel')
        .set({directChannelId: slackChannelId === slackUserId ? null : slackChannelId})
        .where('userId', '=', viewerId)
        .where('teamId', '=', teamId)
        .where('service', '=', 'slack')
        .execute()
    }
  }
  dataLoader.get('notificationPreferencesByUserId').clear(viewerId)
  dataLoader.get('notificationWays').clearAll()
  dataLoader.get('notificationChannelsByTeamId').clear(teamId)
  return {userId: viewerId, teamId, events}
}

export default setSlackNotification
