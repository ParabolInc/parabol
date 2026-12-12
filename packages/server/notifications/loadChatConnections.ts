import type {DataLoaderInstance} from '../dataloader/RootDataLoader'
import getWebhookName from './getWebhookName'
import type {ChatService} from './notificationEventWays'

export interface ChatConnection {
  service: ChatService
  /** The Slack workspace's id, or the webhook provider's id */
  connectionId: string
  name: string
  accountName: string | null
  slackUserId: string | null
  botAccessToken: string | null
}

/** A user's chat tools: each Slack workspace they connected, whichever teams that was from, and each webhook they turned on */
const loadChatConnections = async (
  dataLoader: DataLoaderInstance,
  userId: string
): Promise<ChatConnection[]> => {
  const [slackAuths, webhookProviders] = await Promise.all([
    dataLoader.get('slackAuthByUserId').load(userId),
    dataLoader.get('webhookProvidersByUserId').load(userId)
  ])
  // the latest connected row of each workspace holds the token Slack most recently gave
  const workspaceAuths = new Map(
    slackAuths
      .filter((auth) => auth.isActive && auth.botAccessToken)
      .sort((authA, authB) => authA.updatedAt.getTime() - authB.updatedAt.getTime())
      .map((auth) => [auth.slackTeamId, auth])
  )
  const slackConnections = [...workspaceAuths.values()].map((auth) => ({
    service: 'slack' as const,
    connectionId: auth.slackTeamId,
    name: auth.slackTeamName,
    accountName: auth.slackUserName,
    slackUserId: auth.slackUserId,
    botAccessToken: auth.botAccessToken
  }))
  const webhookConnections = webhookProviders.flatMap((provider) => {
    const {id, service} = provider
    if (service !== 'mattermost' && service !== 'msTeams') return []
    return {
      service,
      connectionId: String(id),
      name: getWebhookName({service, webhookUrl: provider.webhookUrl}),
      accountName: null,
      slackUserId: null,
      botAccessToken: null
    }
  })
  return [...slackConnections, ...webhookConnections]
}

export default loadChatConnections
