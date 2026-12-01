import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import type {SetNotificationStatusPayloadSource} from '../graphql/public/types/SetNotificationStatusPayload'
import publish from '../utils/publish'

export default function publishUnreadCount(userIds: string[], mutatorId?: string): void {
  new Set(userIds).forEach((userId) => {
    const source: SetNotificationStatusPayloadSource = {
      notificationId: null,
      changedNotificationIds: [],
      userId
    }
    publish(SubscriptionChannel.NOTIFICATION, userId, 'SetNotificationStatusPayload', source, {
      mutatorId
    })
  })
}
