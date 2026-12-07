import {useNavigate} from '@tanstack/react-router'
import {type RefObject, useMemo} from 'react'
import useNotificationHotkeys from '../useNotificationHotkeys'
import type {HistoryRow} from './HistoryRow'

interface Input {
  rows: readonly HistoryRow[]
  selectedRowId: string | null
  isWide: boolean
  isScopeLoaded: boolean
  paneRef: RefObject<HTMLElement | null>
}

const useHistoryHotkeys = ({rows, selectedRowId, isWide, isScopeLoaded, paneRef}: Input) => {
  const rowIds = useMemo(() => (isScopeLoaded ? rows.map(({id}) => id) : []), [rows, isScopeLoaded])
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
  useNotificationHotkeys({rowIds, selectedId: selectedRowId, isWide, paneRef, selectRow})
}

export default useHistoryHotkeys
