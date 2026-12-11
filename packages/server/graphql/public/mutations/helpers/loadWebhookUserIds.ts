import type {DataLoaderWorker} from '../../../graphql'

/** Everyone who turned a webhook on for a team. They share one list of the events it posts */
const loadWebhookUserIds = async (
  dataLoader: DataLoaderWorker,
  teamId: string,
  providerId: number
) => {
  const teamChannels = await dataLoader.get('notificationChannelsByTeamId').load(teamId)
  return teamChannels
    .filter(({service, connectionId}) => service !== 'slack' && connectionId === String(providerId))
    .map(({userId, service}) => ({userId, service}))
}

export default loadWebhookUserIds
