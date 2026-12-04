import type {InboxNotification} from './useInboxNotifications'

export interface InboxSections {
  unread: readonly InboxNotification[]
  read: readonly InboxNotification[]
}

const getInboxSections = (
  notifications: readonly InboxNotification[],
  heldUnreadIds: ReadonlySet<string>
): InboxSections => {
  const isInUnreadSection = ({id, status}: InboxNotification) =>
    status === 'UNREAD' || heldUnreadIds.has(id)
  return {
    unread: notifications.filter(isInUnreadSection),
    read: notifications.filter((notification) => !isInUnreadSection(notification))
  }
}

export default getInboxSections
