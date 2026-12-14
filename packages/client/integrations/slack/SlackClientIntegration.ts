import type Atmosphere from '../../Atmosphere'
import slackLogo from '../../styles/theme/images/graphics/slack-color.svg'
import SlackClientManager from '../../utils/SlackClientManager'
import {
  type ClientIntegrationCapabilities,
  ClientIntegrationDefinition,
  type ConnectParams,
  type ProviderLogoAsset
} from '../platform/ClientIntegrationDefinition'
import fetchSlackChannels from './fetchSlackChannels'
import SlackIcon from './SlackIcon'
import {slackIntegrationMeta} from './shared/slackIntegrationMeta'

export class SlackClientIntegration extends ClientIntegrationDefinition {
  readonly service = slackIntegrationMeta.service
  readonly title = slackIntegrationMeta.title
  readonly description = slackIntegrationMeta.description
  readonly Icon = SlackIcon
  readonly logo: ProviderLogoAsset = {src: slackLogo}
  readonly capabilities: ClientIntegrationCapabilities = {
    notify: {
      fetchChannels: fetchSlackChannels,
      getChannelUrl: (slackTeamId, channelId) =>
        `https://app.slack.com/client/${slackTeamId}/${channelId}`,
      isDirectChannel: (channelId) => channelId.startsWith('D') || channelId.startsWith('U')
    }
  }
  connect(atmosphere: Atmosphere, {teamId, mutationProps, provider}: ConnectParams) {
    if (!provider?.clientId) return false
    SlackClientManager.openOAuth(atmosphere, provider.id, provider.clientId, teamId, mutationProps)
    return true
  }
}
