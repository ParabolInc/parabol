import {getNewDataLoader} from '../dataloader/getNewDataLoader'
import logError from '../utils/logError'
import getNotificationEvent from './getNotificationEvent'
import getNotificationPushMessage, {type PushedNotification} from './getNotificationPushMessage'
import getVapidKeys from './getVapidKeys'
import sendPushNotifications from './sendPushNotifications'

/**
 * Pushes each notification whose recipient takes its event by push. A notification that belongs to no event
 * users choose ways for is never pushed. It goes by what was asked for, so the app way being off changes nothing here.
 * It never throws and reads through its own loader, so a caller can fire it and move on
 */
const sendNotificationPushes = async (notifications: readonly PushedNotification[]) => {
  if (notifications.length === 0 || !getVapidKeys()) return
  const dataLoader = getNewDataLoader('sendNotificationPushes')
  try {
    await Promise.all(
      notifications.map(async (notification) => {
        const {type, involvement = null, userId, meetingId} = notification
        const event = getNotificationEvent({type, involvement})
        if (!event) return
        const meeting = meetingId ? await dataLoader.get('newMeetings').load(meetingId) : null
        const teamId = notification.teamId ?? meeting?.teamId ?? null
        const ways = await dataLoader.get('notificationWays').load({userId, teamId, event})
        if (!ways.includes('push')) return
        await sendPushNotifications(
          [userId],
          getNotificationPushMessage(notification, event, meeting?.name)
        )
      })
    )
  } catch (e) {
    logError(e instanceof Error ? e : new Error(String(e)))
  } finally {
    dataLoader.dispose()
  }
}

export default sendNotificationPushes
