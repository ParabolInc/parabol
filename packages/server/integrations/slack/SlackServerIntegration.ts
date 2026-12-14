import {slackIntegrationMeta} from 'parabol-client/integrations/slack/shared/slackIntegrationMeta'
import loadNotifyTargets from '../../notifications/loadNotifyTargets'
import type {IntegrationAuth} from '../../postgres/types'
import type {TIntegrationProvider} from '../../postgres/types/IntegrationProvider'
import SlackServerManager from '../../utils/SlackServerManager'
import {
  type NotifierCapabilities,
  NotifierIntegrationDefinition
} from '../platform/NotifierIntegrationDefinition'
import type {IntegrationCtx} from '../platform/ServerIntegrationDefinition'
import joinSlackChannel from './joinSlackChannel'
import {isSlackAuth, SlackSingleChannelNotifier, sendSlackNotificationToUser} from './SlackNotifier'

const getSlackUserId = (auth: IntegrationAuth) => (isSlackAuth(auth) ? auth.meta.slackUserId : null)

export class SlackServerIntegration extends NotifierIntegrationDefinition {
  readonly service = slackIntegrationMeta.service
  readonly title = slackIntegrationMeta.title
  readonly authStrategy = 'oauth2' as const
  readonly capabilities: NotifierCapabilities = {
    notify: {
      loadNotifiers: async (ctx) => {
        const targets = await loadNotifyTargets(ctx, this.service, getSlackUserId)
        return targets.map(SlackSingleChannelNotifier)
      },
      getConnectionName: (auth) => (isSlackAuth(auth) ? auth.meta.slackTeamName : this.title),
      getDirectChannelId: getSlackUserId,
      // a channel the bot can't join, such as a private one it wasn't invited to, becomes a message to the person from @Parabol
      getFirstChannelId: async (auth, pickedChannelId) => {
        const slackUserId = getSlackUserId(auth)
        if (!slackUserId || !auth.accessToken) return pickedChannelId ?? ''
        if (!pickedChannelId) return slackUserId
        const manager = new SlackServerManager(auth.accessToken)
        const joinRes = await joinSlackChannel(manager, pickedChannelId)
        return joinRes.ok ? joinRes.channelId : slackUserId
      },
      sendNotificationToUser: sendSlackNotificationToUser
    }
  }

  async isAvailable(ctx: IntegrationCtx) {
    return !!(await this.getGlobalProvider(ctx))
  }

  async getSharedProviders(): Promise<TIntegrationProvider[]> {
    return []
  }
}
