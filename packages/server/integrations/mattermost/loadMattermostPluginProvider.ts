import type {DataLoaderWorker} from '../../graphql/graphql'
import type {
  IntegrationProviderMattermostPlugin,
  TIntegrationProvider
} from '../../postgres/types/IntegrationProvider'

const isPluginProvider = (
  provider: TIntegrationProvider
): provider is IntegrationProviderMattermostPlugin =>
  provider.service === 'mattermost' && provider.authStrategy === 'sharedSecret'

/** The Mattermost server a team's org pinned for the plugin, else the one this Parabol instance was configured with */
const loadMattermostPluginProvider = async (dataLoader: DataLoaderWorker, teamId: string) => {
  const team = await dataLoader.get('teams').load(teamId)
  if (!team) return undefined
  const providers = await dataLoader
    .get('sharedIntegrationProviders')
    .load({service: 'mattermost', orgIds: [team.orgId], teamIds: []})
  const pluginProviders = providers.filter(isPluginProvider)
  return (
    pluginProviders.find(({scope, orgId}) => scope === 'org' && orgId === team.orgId) ??
    pluginProviders.find(({scope}) => scope === 'global')
  )
}

export default loadMattermostPluginProvider
