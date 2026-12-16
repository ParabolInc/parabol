import ms from 'ms'
import getKysely from '../postgres/getKysely'
import {requestUntrusted} from '../utils/fetchUntrusted'
import {Logger} from '../utils/Logger'
import logError from '../utils/logError'
import createVapidAuthorization from './createVapidAuthorization'
import encryptWebPushMessage from './encryptWebPushMessage'
import getVapidKeys from './getVapidKeys'
import isPushServiceEndpoint from './isPushServiceEndpoint'

export interface PushMessage {
  title: string
  body?: string
  /** Where a click on the notification goes, a path in this app */
  url: string
  /** A later notification with the same tag replaces the earlier one in the browser */
  tag: string
}

interface PushSubscriptionKeys {
  id: number
  endpoint: string
  p256dh: string
  auth: string
}

// How long a push service holds a message for a browser that is offline. A meeting's start is old news after that
const TIME_TO_LIVE_SECONDS = ms('4h') / 1000
const SEND_TIMEOUT = ms('10s')
const GONE_STATUSES = new Set([404, 410])

const sendToSubscription = async (subscription: PushSubscriptionKeys, plaintext: Buffer) => {
  const {id, endpoint, p256dh, auth} = subscription
  const authorization = createVapidAuthorization(endpoint)
  if (!authorization || !isPushServiceEndpoint(endpoint)) return
  const {host} = new URL(endpoint)
  try {
    const response = await requestUntrusted(endpoint, {
      method: 'POST',
      headers: {
        Authorization: authorization,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: String(TIME_TO_LIVE_SECONDS),
        Urgency: 'normal'
      },
      body: encryptWebPushMessage(plaintext, {p256dh, auth}),
      signal: AbortSignal.timeout(SEND_TIMEOUT)
    })
    await response.body?.cancel()
    if (GONE_STATUSES.has(response.status)) {
      await getKysely().deleteFrom('PushSubscription').where('id', '=', id).execute()
    } else if (!response.ok) {
      Logger.warn(`Push service ${host} answered ${response.status}`)
    }
  } catch (e) {
    Logger.warn(`Push to ${host} failed`, e)
  }
}

/**
 * Shows a notification in every browser these users allowed. It never throws, so a caller can fire it and move on:
 * a push repeats what the user finds in the app anyway
 */
const sendPushNotifications = async (userIds: readonly string[], message: PushMessage) => {
  if (userIds.length === 0 || !getVapidKeys()) return
  try {
    const subscriptions = await getKysely()
      .selectFrom('PushSubscription')
      .select(['id', 'endpoint', 'p256dh', 'auth'])
      .where('userId', 'in', userIds)
      .execute()
    const plaintext = Buffer.from(JSON.stringify(message))
    await Promise.all(
      subscriptions.map((subscription) => sendToSubscription(subscription, plaintext))
    )
  } catch (e) {
    logError(e instanceof Error ? e : new Error(String(e)))
  }
}

export default sendPushNotifications
