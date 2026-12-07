import {useEffect, useRef} from 'react'
import revealNotificationRow from '../revealNotificationRow'
import type {HistoryRow} from './HistoryRow'

const useFocusFirstNewHistoryRow = (rows: readonly HistoryRow[]) => {
  const rowCountBeforeRef = useRef<number | null>(null)
  useEffect(() => {
    const rowCountBefore = rowCountBeforeRef.current
    const firstNewRow = rowCountBefore === null ? undefined : rows[rowCountBefore]
    if (!firstNewRow) return
    rowCountBeforeRef.current = null
    if (document.activeElement === document.body) {
      revealNotificationRow(firstNewRow.id, {shouldFocus: true})
    }
  }, [rows])
  return () => {
    rowCountBeforeRef.current = rows.length
  }
}

export default useFocusFirstNewHistoryRow
