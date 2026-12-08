import {useRef} from 'react'
import getSelectedBurstRow from '../getSelectedBurstRow'
import useFocusBurstRowOnRegroup from '../useFocusBurstRowOnRegroup'
import useFocusOpenedRowOnReturn from '../useFocusOpenedRowOnReturn'
import useNotificationsSearchStr from '../useNotificationsSearchStr'
import getSelectedHistoryItem from './getSelectedHistoryItem'
import type {HistoryRow} from './HistoryRow'
import useHistoryHotkeys from './useHistoryHotkeys'

const useHistorySelection = (
  rows: readonly HistoryRow[],
  isWide: boolean,
  isScopeLoaded: boolean
) => {
  const selectedItem = getSelectedHistoryItem(useNotificationsSearchStr('/notifications/history'))
  const {selectedRowId, selectedBurst} = getSelectedBurstRow(rows, selectedItem?.id ?? null)
  const paneRef = useRef<HTMLDivElement>(null)
  useHistoryHotkeys({rows, selectedRowId, isWide, isScopeLoaded, paneRef})
  useFocusOpenedRowOnReturn(selectedRowId, isWide)
  useFocusBurstRowOnRegroup(selectedRowId, selectedBurst)
  return {selectedItem, selectedRowId, selectedBurst, paneRef}
}

export default useHistorySelection
