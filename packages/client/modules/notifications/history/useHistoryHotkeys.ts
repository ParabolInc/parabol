import {useNavigate} from '@tanstack/react-router'
import {type RefObject, useMemo} from 'react'
import useNotificationHotkeys from '../useNotificationHotkeys'
import getRowIdsKeepingSelection from './getRowIdsKeepingSelection'
import type {HistoryRow} from './HistoryRow'

interface Input {
  rows: readonly HistoryRow[]
  rowIds: readonly string[]
  selectedRowId: string | null
  rememberedIndex: number | null
  isWide: boolean
  isScopeLoaded: boolean
  paneRef: RefObject<HTMLElement | null>
}

const useHistoryHotkeys = (input: Input) => {
  const {rows, rowIds, selectedRowId, rememberedIndex, isWide, isScopeLoaded, paneRef} = input
  const navigableRowIds = useMemo(
    () => (isScopeLoaded ? getRowIdsKeepingSelection(rowIds, selectedRowId, rememberedIndex) : []),
    [rowIds, selectedRowId, rememberedIndex, isScopeLoaded]
  )
  const navigate = useNavigate()
  const selectRow = (rowId: string, replace: boolean) => {
    const isMeetingRow = rows.some(({id, kind}) => id === rowId && kind === 'meeting')
    navigate({
      to: '/notifications/history',
      search: (prev) =>
        isMeetingRow
          ? {...prev, meeting: rowId, notification: undefined}
          : {...prev, notification: rowId, meeting: undefined},
      replace
    })
  }
  useNotificationHotkeys({
    rowIds: navigableRowIds,
    selectedId: selectedRowId,
    isWide,
    paneRef,
    selectRow
  })
}

export default useHistoryHotkeys
