import {useEffect, useRef} from 'react'
import revealNotificationRow from '../revealNotificationRow'
import type {HistoryRow} from './HistoryRow'

interface LoadAnchor {
  lastRowId: string | null
}

const getFirstRowAfter = (rows: readonly HistoryRow[], lastRowId: string | null) => {
  if (lastRowId === null) return rows[0]
  const lastRowIndex = rows.findIndex(({id}) => id === lastRowId)
  return lastRowIndex === -1 ? undefined : rows[lastRowIndex + 1]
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
