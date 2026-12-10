import getSelectedNotificationId from '../getSelectedNotificationId'
import getSelectedWhatsNewEntryId from '../getSelectedWhatsNewEntryId'
import getSelectedSupportThreadId from './getSelectedSupportThreadId'

export interface InboxSelection {
  notificationId: string | null
  whatsNewEntryId: string | null
  supportThreadId: string | null
  selectedId: string | null
}

const getInboxSelection = (searchStr: string): InboxSelection => {
  const notificationId = getSelectedNotificationId(searchStr)
  const whatsNewEntryId = getSelectedWhatsNewEntryId(searchStr)
  const supportThreadId = getSelectedSupportThreadId(searchStr)
  return {
    notificationId,
    whatsNewEntryId,
    supportThreadId,
    selectedId: notificationId ?? whatsNewEntryId ?? supportThreadId
  }
}

export default getInboxSelection
