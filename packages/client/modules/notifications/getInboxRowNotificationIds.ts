import type {InboxNotification} from './useInboxNotifications'

const getInboxRowNotificationIds = ({id, burst}: InboxNotification): readonly string[] =>
  burst?.notificationIds ?? [id]

export default getInboxRowNotificationIds
