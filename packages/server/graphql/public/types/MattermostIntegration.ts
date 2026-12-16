import {isNotNull} from '../../../../client/utils/predicates'
import type {DataLoaderWorker} from '../../graphql'
import type {MattermostIntegrationResolvers} from '../resolverTypes'

export type MattermostIntegrationSource = {
  teamId: string
  userId: string
}

const loadPluginChannelSettings = async (teamId: string, dataLoader: DataLoaderWorker) => {
  const [mattermostProvider] = await dataLoader
    .get('sharedIntegrationProviders')
    .load({service: 'mattermost', orgIds: [], teamIds: []})
  if (!mattermostProvider || mattermostProvider.authStrategy !== 'sharedSecret') return []
  const {id: providerId} = mattermostProvider
  return dataLoader.get('teamNotificationSettingsByProviderIdAndTeamId').load({providerId, teamId})
}

const MattermostIntegration: MattermostIntegrationResolvers = {
  teamNotificationSettings: async ({teamId}, {channel}, {dataLoader}) => {
    if (!channel) return null
    const pluginChannelSettings = await loadPluginChannelSettings(teamId, dataLoader)
    return pluginChannelSettings.find(({channelId}) => channelId === channel) ?? null
  },

  linkedChannels: async ({teamId}, _args, {dataLoader}) => {
    const pluginChannelSettings = await loadPluginChannelSettings(teamId, dataLoader)
    return pluginChannelSettings.map(({channelId}) => channelId).filter(isNotNull)
  }
}

export default MattermostIntegration
