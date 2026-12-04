import {useEffect, useRef} from 'react'
import type {NotificationBurst} from './groupNotificationBursts'
import isNotificationRowFocused from './isNotificationRowFocused'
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
    if (isSameBurst && isNotificationRowFocused(splitOffIds)) {
      revealNotificationRow(selectedRowId, {shouldFocus: true})
    }
  }, [selectedRowId, selectedBurst])
}

export default useFocusBurstRowOnRegroup
