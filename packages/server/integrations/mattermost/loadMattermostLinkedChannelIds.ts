import {isNotNull} from 'parabol-client/utils/predicates'
import type {DataLoaderWorker} from '../../graphql/graphql'

/** The channels the plugin linked to a team, whoever on it linked them. A webhook posts to the channel it was made for, so only the plugin's links name one */
const loadMattermostLinkedChannelIds = async (dataLoader: DataLoaderWorker, teamId: string) => {
  const teamChannels = await dataLoader.get('notificationChannelsByTeamId').load(teamId)
  const linkedChannelIds = teamChannels
    .filter(({service, isDefault}) => service === 'mattermost' && !isDefault)
    .map(({channelId}) => channelId)
    .filter(isNotNull)
  return [...new Set(linkedChannelIds)]
}

export default loadMattermostLinkedChannelIds
