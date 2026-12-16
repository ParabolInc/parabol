import {useEffect, useRef} from 'react'
import revealNotificationRow from './revealNotificationRow'
import useRememberedRowIndex from './useRememberedRowIndex'

const useFocusOpenedRowOnReturn = (
  selectedId: string | null,
  isWide: boolean,
  rowIds?: readonly string[],
  emptyFocusId?: string
) => {
  const rememberedIndex = useRememberedRowIndex(rowIds ?? [], selectedId)
  const openedRowRef = useRef({id: selectedId, index: rememberedIndex})
  useEffect(() => {
    const {id: openedId, index: openedIndex} = openedRowRef.current
    openedRowRef.current = {id: selectedId, index: rememberedIndex}
    if (isWide || selectedId || !openedId) return
    if (!rowIds || rowIds.includes(openedId)) {
      revealNotificationRow(openedId, {shouldFocus: true})
      return
    }
    const replacingRowId = rowIds[Math.min(openedIndex ?? 0, rowIds.length - 1)]
    if (replacingRowId) {
      revealNotificationRow(replacingRowId, {shouldFocus: true})
    } else if (emptyFocusId) {
      document.getElementById(emptyFocusId)?.focus()
    }
  }, [selectedId, isWide, rowIds, emptyFocusId, rememberedIndex])
}

export default useFocusOpenedRowOnReturn
