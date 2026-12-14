import {mattermostIntegrationMeta} from 'parabol-client/integrations/mattermost/shared/mattermostIntegrationMeta'
import getWebhookName from '../../notifications/getWebhookName'
import {
  type NotifierCapabilities,
  NotifierIntegrationDefinition
} from '../platform/NotifierIntegrationDefinition'
import {isMattermostWebhookDisabled, loadMattermostNotifiers} from './MattermostNotifier'

export class MattermostServerIntegration extends NotifierIntegrationDefinition {
  readonly service = mattermostIntegrationMeta.service
  readonly title = mattermostIntegrationMeta.title
  readonly authStrategy = 'webhook' as const
  readonly capabilities: NotifierCapabilities = {
    notify: {
      loadNotifiers: loadMattermostNotifiers,
      getConnectionName: (_auth, provider) => getWebhookName(provider?.webhookUrl, this.title)
    }
  }

  async isAvailable() {
    return !isMattermostWebhookDisabled
  }
}
