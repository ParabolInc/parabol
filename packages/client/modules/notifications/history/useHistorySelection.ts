import {useMemo, useRef} from 'react'
import getSelectedBurstRow from '../getSelectedBurstRow'
import {HISTORY_TAB_ID} from '../NotificationsTabs'
import usePreloadPaneNeighbours from '../pane/usePreloadPaneNeighbours'
import type {ScopeFilterValue} from '../scope/ScopeFilterValue'
import useFocusBurstRowOnRegroup from '../useFocusBurstRowOnRegroup'
import useFocusOpenedRowOnReturn from '../useFocusOpenedRowOnReturn'
import useNotificationsSearchStr from '../useNotificationsSearchStr'
import useRememberedRowIndex from '../useRememberedRowIndex'
import getSelectedHistoryItem from './getSelectedHistoryItem'
import type {HistoryRow} from './HistoryRow'
import useHistoryHotkeys from './useHistoryHotkeys'

const useHistorySelection = (
  rows: readonly HistoryRow[],
  isWide: boolean,
  isScopeLoaded: boolean,
  shownScope: ScopeFilterValue
) => {
  const selectedItem = getSelectedHistoryItem(useNotificationsSearchStr('/notifications/history'))
  const {selectedRowId, selectedBurst} = getSelectedBurstRow(rows, selectedItem?.id ?? null)
  const paneRef = useRef<HTMLDivElement>(null)
  const rowIds = useMemo(() => rows.map(({id}) => id), [rows])
  const rowKindById = useMemo(() => new Map(rows.map(({id, kind}) => [id, kind])), [rows])
  const rememberedIndex = useRememberedRowIndex(rowIds, selectedRowId, JSON.stringify(shownScope))
  useHistoryHotkeys({rows, rowIds, selectedRowId, rememberedIndex, isWide, isScopeLoaded, paneRef})
  useFocusOpenedRowOnReturn(selectedRowId, isWide, rowIds, HISTORY_TAB_ID)
  useFocusBurstRowOnRegroup(selectedRowId, selectedBurst)
  usePreloadPaneNeighbours(rowIds, (id) => rowKindById.get(id) ?? null, selectedRowId)
  return {selectedItem, selectedRowId, selectedBurst, paneRef}
}

export default useHistorySelection
