import type {DataLoaderInstance} from '../dataloader/RootDataLoader'
import isValid from '../graphql/isValid'
import type {
  NotifyCapability,
  NotifyTarget
} from '../integrations/platform/ServerIntegrationDefinition'
import type {ChatNotificationEvent, ChatService} from './notificationEventWays'

interface TeamEvent {
  dataLoader: DataLoaderInstance
  teamId: string
  event: ChatNotificationEvent
}

/**
 * Where a chat tool posts an event for a team: once in each place of someone who wants the event there,
 * with the login their channel for the team names
 */
const loadNotifyTargets = async (
  {dataLoader, teamId, event}: TeamEvent,
  service: ChatService,
  getDirectChannelId?: NotifyCapability['getDirectChannelId']
): Promise<NotifyTarget[]> => {
  // Where a tool can message a member alone, that message is their own Team Health reminder (see sendNotificationToUser),
  // so the channel post for the reminder follows what they chose for a meeting starting
  const channelEvent =
    getDirectChannelId && event === 'TEAM_HEALTH_RESPONSE_DUE' ? 'meetingStart' : event
  const teamChannels = await dataLoader.get('notificationChannelsByTeamId').load(teamId)
  const memberTargets = await Promise.all(
    teamChannels
      .filter((channel) => channel.service === service)
      .map(async ({userId, integrationId, channelId, directChannelId}) => {
        const [ways, integrationAuth] = await Promise.all([
          dataLoader.get('notificationWays').load({userId, teamId, event: channelEvent}),
          dataLoader.get('integrationAuths').load(integrationId)
        ])
        if (!ways.includes(service) || !integrationAuth) return null
        const provider = await dataLoader
          .get('integrationProviders')
          .load(integrationAuth.providerId)
        if (!provider) return null
        // the timer running out is the member's own alert, sent to them directly unless it always went to a channel
        const postChannelId =
          getDirectChannelId && event === 'MEETING_STAGE_TIME_LIMIT_END'
            ? (directChannelId ?? getDirectChannelId(integrationAuth))
            : channelId
        // a webhook is its own channel, and any other login needs one to post to
        if (!postChannelId && provider.authStrategy !== 'webhook') return null
        return {auth: {...integrationAuth, teamId}, provider, channelId: postChannelId}
      })
  )
  const postedPlaces = new Set<string>()
  return memberTargets.filter(isValid).filter(({auth, provider, channelId}) => {
    const place = `${provider.id}:${auth.providerUserId}:${channelId}`
    if (postedPlaces.has(place)) return false
    postedPlaces.add(place)
    return true
  })
}

export default loadNotifyTargets
