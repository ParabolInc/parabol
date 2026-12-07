import type {Insertable, Selectable} from 'kysely'
import publishNotification from '../graphql/public/mutations/helpers/publishNotification'
import getKysely from '../postgres/getKysely'
import type {Notification} from '../postgres/types/pg'

export default async function insertAndPublishNotifications(
  notifications: Insertable<Notification>[],
  mutatorId?: string
): Promise<Selectable<Notification>[]> {
  if (notifications.length === 0) return []
  const insertedNotifications = await getKysely()
    .insertInto('Notification')
    .values(notifications)
    .returningAll()
    .execute()
  // no operationId: callers insert mid-mutation, and a publish would freeze the dataloader its later payloads share
  insertedNotifications.forEach((notification) => {
    publishNotification(notification, {mutatorId})
  })
  return insertedNotifications
}
