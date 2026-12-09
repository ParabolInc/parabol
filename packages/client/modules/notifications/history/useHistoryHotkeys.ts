import {useNavigate} from '@tanstack/react-router'
import {type RefObject, useMemo} from 'react'
import getSelectionSearch from '../getSelectionSearch'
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
    const kind = rows.find(({id}) => id === rowId)?.kind ?? 'notification'
    navigate({
      to: '/notifications/history',
      search: (prev) => ({...prev, ...getSelectionSearch({kind, id: rowId})}),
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
