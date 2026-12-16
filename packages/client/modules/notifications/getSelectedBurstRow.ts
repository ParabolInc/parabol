import type {NotificationBurst} from './groupNotificationBursts'

export interface SelectedBurstRow {
  selectedRowId: string | null
  selectedBurst: NotificationBurst | null
}

interface BurstAwareRow {
  id: string
  burst: NotificationBurst | null
}

const getSelectedBurstRow = (
  listRows: readonly BurstAwareRow[],
  selectedId: string | null
): SelectedBurstRow => {
  if (selectedId) {
    for (const {id, burst} of listRows) {
      if (burst?.notificationIds.includes(selectedId)) {
        return {selectedRowId: id, selectedBurst: burst}
      }
    }
  }
  return {selectedRowId: selectedId, selectedBurst: null}
}

export default getSelectedBurstRow
