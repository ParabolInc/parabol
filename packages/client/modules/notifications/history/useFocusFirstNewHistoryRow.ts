import {useEffect, useRef} from 'react'
import revealNotificationRow from '../revealNotificationRow'
import getFirstRowAfter from './getFirstRowAfter'
import type {HistoryRow} from './HistoryRow'

interface LoadAnchor {
  lastRowId: string | null
}

const useFocusFirstNewHistoryRow = (rows: readonly HistoryRow[]) => {
  const loadAnchorRef = useRef<LoadAnchor | null>(null)
  useEffect(() => {
    const loadAnchor = loadAnchorRef.current
    const firstNewRow = loadAnchor ? getFirstRowAfter(rows, loadAnchor.lastRowId) : undefined
    if (!firstNewRow) return
    loadAnchorRef.current = null
    if (document.activeElement === document.body) {
      revealNotificationRow(firstNewRow.id, {shouldFocus: true})
    }
  }, [rows])
  return () => {
    loadAnchorRef.current = {lastRowId: rows.at(-1)?.id ?? null}
  }
}

export default useFocusFirstNewHistoryRow
