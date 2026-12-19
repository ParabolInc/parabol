import {mattermostIntegrationMeta} from 'parabol-client/integrations/mattermost/shared/mattermostIntegrationMeta'
import getWebhookName from '../../notifications/getWebhookName'
import {
  type NotifierCapabilities,
  NotifierIntegrationDefinition
} from '../platform/NotifierIntegrationDefinition'
import {isMattermostWebhookDisabled, loadMattermostNotifiers} from './MattermostNotifier'

/**
 * A Mattermost login is a webhook someone made, or a channel someone linked from the Parabol plugin.
 * Both post to one channel only, so neither has a channel to choose; the plugin's channels are linked from Mattermost
 */
export class MattermostServerIntegration extends NotifierIntegrationDefinition {
  readonly service = mattermostIntegrationMeta.service
  readonly title = mattermostIntegrationMeta.title
  readonly authStrategy = 'webhook' as const
  readonly capabilities: NotifierCapabilities = {
    notify: {
      loadNotifiers: loadMattermostNotifiers,
      getConnectionName: (auth, provider) =>
        (auth.service === 'mattermost' && auth.meta?.channelName) ||
        getWebhookName(provider?.webhookUrl ?? provider?.serverBaseUrl, this.title)
    }
  }

  async isAvailable() {
    return !isMattermostWebhookDisabled
  }
}
