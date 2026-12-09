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
  whatsNewEntries: readonly InboxWhatsNewEntry[] = [],
  readAfter: string | null = null
): InboxSections => {
  const isUnreadOrHeld = (row: InboxNotification | InboxWhatsNewEntry) =>
    row.status === 'UNREAD' || getInboxRowNotificationIds(row).some((id) => heldUnreadIds.has(id))
  const isInReadWindow = ({createdAt}: InboxWhatsNewEntry) =>
    readAfter === null || new Date(createdAt).getTime() > new Date(readAfter).getTime()
  return {
    whatsNew: whatsNewEntries.filter(isUnreadOrHeld),
    unread: notifications.filter(isUnreadOrHeld),
    read: notifications.filter((notification) => !isUnreadOrHeld(notification)),
    readWhatsNew: whatsNewEntries.filter((entry) => !isUnreadOrHeld(entry) && isInReadWindow(entry))
  }
}

export default getInboxSections
