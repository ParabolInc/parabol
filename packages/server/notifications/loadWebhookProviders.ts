import type {DataLoaderInstance} from '../dataloader/RootDataLoader'
import isValid from '../graphql/isValid'
import type {NotificationEvent} from './notificationEventWays'

/** The webhooks that post an event for a team: each one that someone turned on for the team and still wants the event from, once */
const loadWebhookProviders = async (
  dataLoader: DataLoaderInstance,
  teamId: string,
  service: 'mattermost' | 'msTeams',
  event: NotificationEvent
) => {
  const teamChannels = await dataLoader.get('notificationChannelsByTeamId').load(teamId)
  const providerIds = await Promise.all(
    teamChannels
      .filter((channel) => channel.service === service)
      .map(async ({userId, connectionId}) => {
        const ways = await dataLoader.get('notificationWays').load({userId, teamId, event})
        return ways.includes(service) && connectionId ? Number(connectionId) : null
      })
  )
  const providers = await Promise.all(
    [...new Set(providerIds.filter(isValid))].map((providerId) =>
      dataLoader.get('integrationProviders').load(providerId)
    )
  )
  return providers.filter(isValid)
}

export default loadWebhookProviders
