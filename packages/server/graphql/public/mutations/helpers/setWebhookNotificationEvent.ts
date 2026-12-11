import setNotificationWay from '../../../../notifications/setNotificationWay'
import type {DataLoaderWorker} from '../../../graphql'
import type {SlackNotificationEventEnum} from '../../resolverTypes'
import loadWebhookUserIds from './loadWebhookUserIds'

/** Turns an event on or off for a team's webhook, for everyone who turned the webhook on */
const setWebhookNotificationEvent = async (
  dataLoader: DataLoaderWorker,
  webhook: {providerId: number; teamId: string},
  event: SlackNotificationEventEnum,
  isOn: boolean
) => {
  const {providerId, teamId} = webhook
  if (event === 'TOPIC_SHARED') return
  const webhookUsers = await loadWebhookUserIds(dataLoader, teamId, providerId)
  for (const {userId, service} of webhookUsers) {
    await setNotificationWay({userId, teamId, event, way: service, isOn})
    dataLoader.get('notificationPreferencesByUserId').clear(userId)
  }
  dataLoader.get('notificationWays').clearAll()
}

export default setWebhookNotificationEvent
