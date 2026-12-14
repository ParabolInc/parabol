import {msTeamsIntegrationMeta} from 'parabol-client/integrations/msTeams/shared/msTeamsIntegrationMeta'
import getWebhookName from '../../notifications/getWebhookName'
import {
  type NotifierCapabilities,
  NotifierIntegrationDefinition
} from '../platform/NotifierIntegrationDefinition'
import {isMSTeamsWebhookDisabled, loadMSTeamsNotifiers} from './MSTeamsNotifier'

export class MSTeamsServerIntegration extends NotifierIntegrationDefinition {
  readonly service = msTeamsIntegrationMeta.service
  readonly title = msTeamsIntegrationMeta.title
  readonly authStrategy = 'webhook' as const
  readonly capabilities: NotifierCapabilities = {
    notify: {
      loadNotifiers: loadMSTeamsNotifiers,
      getConnectionName: (_auth, provider) => getWebhookName(provider?.webhookUrl, this.title)
    }
  }

  async isAvailable() {
    return !isMSTeamsWebhookDisabled
  }
}
