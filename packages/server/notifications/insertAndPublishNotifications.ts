import type {Insertable, Selectable} from 'kysely'
import {getNewDataLoader} from '../dataloader/getNewDataLoader'
import publishNotification from '../graphql/public/mutations/helpers/publishNotification'
import getKysely from '../postgres/getKysely'
import type {Notification} from '../postgres/types/pg'
import filterNotificationsByWay from './filterNotificationsByWay'
import sendNotificationPushes from './sendNotificationPushes'

/**
 * Saves and publishes the notifications whose recipient takes that event in the app, and returns those.
 * A caller that also sends the event another way must go by what it asked for, not by what came back
 */
export default async function insertAndPublishNotifications(
  notifications: Insertable<Notification>[],
  mutatorId?: string
): Promise<Selectable<Notification>[]> {
  if (notifications.length === 0) return []
  sendNotificationPushes(notifications)
  // its own loader, so a choice the caller's loader read before the user changed it can't leak in
  const dataLoader = getNewDataLoader('insertAndPublishNotifications')
  const appNotifications = await filterNotificationsByWay(notifications, 'app', dataLoader).finally(
    () => dataLoader.dispose()
  )
  if (appNotifications.length === 0) return []
  const insertedNotifications = await getKysely()
    .insertInto('Notification')
    .values(appNotifications)
    .returningAll()
    .execute()
  // no operationId: callers insert mid-mutation, and a publish would freeze the dataloader its later payloads share
  insertedNotifications.forEach((notification) => {
    publishNotification(notification, {mutatorId})
  })
  return insertedNotifications
}
