import getInboxRowNotificationIds from './getInboxRowNotificationIds'
import type {InboxNotification} from './useInboxNotifications'
import type {InboxWhatsNewEntry} from './whatsNew/useInboxWhatsNew'

export interface InboxSections {
  whatsNew: readonly InboxWhatsNewEntry[]
  unread: readonly InboxNotification[]
  read: readonly InboxNotification[]
  readWhatsNew: readonly InboxWhatsNewEntry[]
}

const getInboxSections = (
  notifications: readonly InboxNotification[],
  heldUnreadIds: ReadonlySet<string>,
  whatsNewEntries: readonly InboxWhatsNewEntry[] = []
): InboxSections => {
  const isUnreadOrHeld = (row: InboxNotification | InboxWhatsNewEntry) =>
    row.status === 'UNREAD' || getInboxRowNotificationIds(row).some((id) => heldUnreadIds.has(id))
  return {
    whatsNew: whatsNewEntries.filter(isUnreadOrHeld),
    unread: notifications.filter(isUnreadOrHeld),
    read: notifications.filter((notification) => !isUnreadOrHeld(notification)),
    readWhatsNew: whatsNewEntries.filter((entry) => !isUnreadOrHeld(entry))
  }
}

export default getInboxSections
