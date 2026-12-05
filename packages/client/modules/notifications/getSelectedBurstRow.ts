import type {NotificationBurst} from './groupNotificationBursts'
import type {InboxNotification} from './useInboxNotifications'

export interface SelectedBurstRow {
  selectedRowId: string | null
  selectedBurst: NotificationBurst | null
}

const getSelectedBurstRow = (
  inboxRows: readonly InboxNotification[],
  selectedId: string | null
): SelectedBurstRow => {
  if (selectedId) {
    for (const {id, burst} of inboxRows) {
      if (burst?.notificationIds.includes(selectedId)) {
        return {selectedRowId: id, selectedBurst: burst}
      }
    }
  }
  return {selectedRowId: selectedId, selectedBurst: null}
}

export default getSelectedBurstRow
