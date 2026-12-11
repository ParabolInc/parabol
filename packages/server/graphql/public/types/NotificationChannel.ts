import IntegrationProviderId from '../../../../client/shared/gqlIds/IntegrationProviderId'
import getWebhookName from '../../../notifications/getWebhookName'
import type {ChatService} from '../../../notifications/notificationEventWays'
import type {NotificationChannel as NotificationChannelDB} from '../../../postgres/types'
import {CipherId} from '../../../utils/CipherId'
import type {NotificationChannelResolvers} from '../resolverTypes'

export type NotificationChannelSource = NotificationChannelDB & {
  service: ChatService
  connectionId: string
}

export const isPostedChannel = (
  channel: NotificationChannelDB
): channel is NotificationChannelSource => channel.service !== null && channel.connectionId !== null

const NotificationChannel: NotificationChannelResolvers = {
  id: ({id}) => CipherId.toClient(id, 'notificationChannel'),
  connectionId: ({service, connectionId}) =>
    service === 'slack' ? connectionId : IntegrationProviderId.join(Number(connectionId)),
  connectionName: async ({userId, service, connectionId}, _args, {dataLoader}) => {
    if (service === 'slack') {
      const slackAuths = await dataLoader.get('slackAuthByUserId').load(userId)
      return slackAuths.find((auth) => auth.slackTeamId === connectionId)?.slackTeamName ?? 'Slack'
    }
    const provider = await dataLoader.get('integrationProviders').load(Number(connectionId))
    return getWebhookName({service, webhookUrl: provider?.webhookUrl ?? null})
  }
}

export default NotificationChannel
