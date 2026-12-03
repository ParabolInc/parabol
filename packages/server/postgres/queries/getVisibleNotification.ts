import isNotificationVisible from '../isNotificationVisible'
import {selectNotifications} from '../select'
import type {AnyNotification} from '../types/Notification'

export default async function getVisibleNotification(
  notificationId: string,
  viewerId: string,
  viewerTeamIds: string[]
): Promise<AnyNotification | null> {
  if (notificationId.includes('\u0000')) return null
  const notification = await selectNotifications()
    .where('id', '=', notificationId)
    .where('userId', '=', viewerId)
    .where(isNotificationVisible(viewerTeamIds))
    .executeTakeFirst()
  return notification ?? null
}
