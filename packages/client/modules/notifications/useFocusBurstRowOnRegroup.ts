import {useEffect, useRef} from 'react'
import getNotificationRowElementId from './getNotificationRowElementId'
import type {NotificationBurst} from './groupNotificationBursts'
import revealNotificationRow from './revealNotificationRow'

const useFocusBurstRowOnRegroup = (
  selectedRowId: string | null,
  selectedBurst: NotificationBurst | null
) => {
  const previousBurstRef = useRef(selectedBurst)
  useEffect(() => {
    const previousBurst = previousBurstRef.current
    previousBurstRef.current = selectedBurst
    if (!selectedRowId || !selectedBurst || !previousBurst) return
    const {notificationIds} = selectedBurst
    const isSameBurst = previousBurst.notificationIds.some((id) => notificationIds.includes(id))
    const splitOffIds = previousBurst.notificationIds.filter((id) => !notificationIds.includes(id))
    const focusedElementId = document.activeElement?.id
    const isSplitOffRowFocused = splitOffIds.some(
      (id) => getNotificationRowElementId(id) === focusedElementId
    )
    if (isSameBurst && isSplitOffRowFocused) {
      revealNotificationRow(selectedRowId, {shouldFocus: true})
    }
  }, [selectedRowId, selectedBurst])
}

export default useFocusBurstRowOnRegroup
