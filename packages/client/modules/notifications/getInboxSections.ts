import getInboxRowNotificationIds from './getInboxRowNotificationIds'
import type {InboxSupportThread} from './support/useInboxSupportThreads'
import type {InboxNotification} from './useInboxNotifications'
import type {InboxWhatsNewEntry} from './whatsNew/useInboxWhatsNew'

export interface InboxSections {
  pinned: readonly InboxSupportThread[]
  whatsNew: readonly InboxWhatsNewEntry[]
  unread: readonly InboxNotification[]
  read: readonly InboxNotification[]
  readWhatsNew: readonly InboxWhatsNewEntry[]
}

const getInboxSections = (
  notifications: readonly InboxNotification[],
  heldUnreadIds: ReadonlySet<string>,
  whatsNewEntries: readonly InboxWhatsNewEntry[] = [],
  readAfter: string | null = null,
  supportThreads: readonly InboxSupportThread[] = [],
  selectedRowId: string | null = null
): InboxSections => {
  const isUnreadOrHeld = (row: InboxNotification | InboxWhatsNewEntry | InboxSupportThread) =>
    row.status === 'UNREAD' || getInboxRowNotificationIds(row).some((id) => heldUnreadIds.has(id))
  const isInReadWindow = ({createdAt}: InboxWhatsNewEntry) =>
    readAfter === null || new Date(createdAt).getTime() > new Date(readAfter).getTime()
  return {
    pinned: supportThreads.filter(
      (supportThread) =>
        supportThread.isOpen || isUnreadOrHeld(supportThread) || supportThread.id === selectedRowId
    ),
    whatsNew: whatsNewEntries.filter(isUnreadOrHeld),
    unread: notifications.filter(isUnreadOrHeld),
    read: notifications.filter((notification) => !isUnreadOrHeld(notification)),
    readWhatsNew: whatsNewEntries.filter((entry) => !isUnreadOrHeld(entry) && isInReadWindow(entry))
  }
}

export default getInboxSections
