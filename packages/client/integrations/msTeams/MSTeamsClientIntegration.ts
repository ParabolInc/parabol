import msTeamsLogo from '../../styles/theme/images/graphics/msteams.svg'
import isMSTeamsAppLink, {MS_TEAMS_APP_LINK_ERROR} from '../../utils/isMSTeamsAppLink'
import {
  type ClientIntegrationCapabilities,
  ClientIntegrationDefinition,
  type ProviderLogoAsset
} from '../platform/ClientIntegrationDefinition'
import MSTeamsIcon from './MSTeamsIcon'
import {msTeamsIntegrationMeta} from './shared/msTeamsIntegrationMeta'

export class MSTeamsClientIntegration extends ClientIntegrationDefinition {
  readonly service = msTeamsIntegrationMeta.service
  readonly title = msTeamsIntegrationMeta.title
  readonly shortTitle = 'Teams'
  readonly description = msTeamsIntegrationMeta.description
  readonly Icon = MSTeamsIcon
  readonly logo: ProviderLogoAsset = {src: msTeamsLogo}
  readonly capabilities: ClientIntegrationCapabilities = {
    notify: {
      webhook: {
        help: 'Make one in Microsoft Teams from the team’s … menu › Connectors › Incoming Webhook.',
        getUrlError: (webhookUrl) =>
          isMSTeamsAppLink(webhookUrl) ? MS_TEAMS_APP_LINK_ERROR : undefined,
        isDisabled: () => !!window.__ACTION__.msTeamsWebhookIntegrationDisabled
      }
    }
  }
  connect() {
    return false
  }
}
