import {useNavigate} from '@tanstack/react-router'
import type {RefObject} from 'react'
import getSelectionSearch from './getSelectionSearch'
import usePreloadPaneNeighbours from './pane/usePreloadPaneNeighbours'
import useFocusBurstRowOnRegroup from './useFocusBurstRowOnRegroup'
import useFocusOpenedRowOnReturn from './useFocusOpenedRowOnReturn'
import type {InboxView} from './useInbox'
import useNotificationHotkeys from './useNotificationHotkeys'

interface Input {
  inbox: InboxView
  isWide: boolean
  paneRef: RefObject<HTMLDivElement | null>
}

const useInboxSelection = ({inbox, isWide, paneRef}: Input) => {
  const {rowIds, rowKindById, selectedRowId, selectedBurst} = inbox
  const navigate = useNavigate()
  const selectRow = (rowId: string, replace: boolean) =>
    navigate({
      to: '/notifications',
      search: (prev) => ({
        ...prev,
        ...getSelectionSearch({kind: rowKindById.get(rowId) ?? 'notification', id: rowId})
      }),
      replace
    })
  useNotificationHotkeys({rowIds, selectedId: selectedRowId, isWide, paneRef, selectRow})
  useFocusOpenedRowOnReturn(selectedRowId, isWide)
  useFocusBurstRowOnRegroup(selectedRowId, selectedBurst)
  usePreloadPaneNeighbours(rowIds, (id) => rowKindById.get(id) ?? null, selectedRowId)
}

export default useInboxSelection
