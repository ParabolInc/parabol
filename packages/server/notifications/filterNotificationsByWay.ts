import type {DataLoaderInstance} from '../dataloader/RootDataLoader'
import type {Notification} from '../postgres/types/pg'
import getNotificationEvent from './getNotificationEvent'
import {isDeliverable, type NotificationWay} from './notificationEventWays'

type RoutedNotification = Pick<Notification, 'type' | 'userId'> &
  Partial<Pick<Notification, 'involvement' | 'teamId' | 'meetingId'>>

/**
 * The notifications their recipient gets a given way. One stays when its event is not something users choose,
 * or cannot be sent that way at all, so a way a user was never offered is never treated as turned off
 */
const filterNotificationsByWay = async <TNotification extends RoutedNotification>(
  notifications: readonly TNotification[],
  way: NotificationWay,
  dataLoader: DataLoaderInstance
) => {
  const isSentThatWay = await Promise.all(
    notifications.map(async ({type, involvement = null, userId, teamId, meetingId}) => {
      const event = getNotificationEvent({type, involvement})
      if (!event || !isDeliverable(event, way)) return true
      const meeting =
        !teamId && meetingId ? await dataLoader.get('newMeetings').load(meetingId) : null
      const ways = await dataLoader
        .get('notificationWays')
        .load({userId, teamId: teamId ?? meeting?.teamId ?? null, event})
      return ways.includes(way)
    })
  )
  return notifications.filter((_, idx) => isSentThatWay[idx])
}

export default filterNotificationsByWay
