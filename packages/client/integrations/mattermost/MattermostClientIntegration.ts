import mattermostLogo from '../../styles/theme/images/graphics/mattermost.svg'
import mattermostWhiteLogo from '../../styles/theme/images/graphics/mattermost-white.svg'
import {
  type ClientIntegrationCapabilities,
  ClientIntegrationDefinition,
  type ProviderLogoAsset
} from '../platform/ClientIntegrationDefinition'
import MattermostIcon from './MattermostIcon'
import {mattermostIntegrationMeta} from './shared/mattermostIntegrationMeta'

export class MattermostClientIntegration extends ClientIntegrationDefinition {
  readonly service = mattermostIntegrationMeta.service
  readonly title = mattermostIntegrationMeta.title
  readonly description = mattermostIntegrationMeta.description
  readonly Icon = MattermostIcon
  readonly logo: ProviderLogoAsset = {src: mattermostLogo, darkSrc: mattermostWhiteLogo}
  readonly capabilities: ClientIntegrationCapabilities = {
    notify: {
      webhook: {
        help: 'Make one in Mattermost under Main Menu › Integrations › Incoming Webhooks.',
        isDisabled: () => !!window.__ACTION__.mattermostWebhookIntegrationDisabled
      }
    }
  }
  connect() {
    return false
  }
}
