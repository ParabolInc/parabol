import getInboxRowNotificationIds from './getInboxRowNotificationIds'
import type {InboxNotification} from './useInboxNotifications'

export interface InboxSections {
  unread: readonly InboxNotification[]
  read: readonly InboxNotification[]
}

const getInboxSections = (
  notifications: readonly InboxNotification[],
  heldUnreadIds: ReadonlySet<string>
): InboxSections => {
  const isInUnreadSection = (notification: InboxNotification) =>
    notification.status === 'UNREAD' ||
    getInboxRowNotificationIds(notification).some((id) => heldUnreadIds.has(id))
  return {
    unread: notifications.filter(isInUnreadSection),
    read: notifications.filter((notification) => !isInUnreadSection(notification))
  }
}

export default getInboxSections
