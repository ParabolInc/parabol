import {useNavigate} from '@tanstack/react-router'
import {type RefObject, useMemo} from 'react'
import getSelectedNotificationId from './getSelectedNotificationId'
import getSelectedWhatsNewEntryId from './getSelectedWhatsNewEntryId'
import getSelectionSearch from './getSelectionSearch'
import useFocusBurstRowOnRegroup from './useFocusBurstRowOnRegroup'
import useFocusOpenedRowOnReturn from './useFocusOpenedRowOnReturn'
import type {InboxView} from './useInbox'
import useNotificationHotkeys from './useNotificationHotkeys'
import useNotificationsSearchStr from './useNotificationsSearchStr'

interface Input {
  inbox: InboxView
  isWide: boolean
  paneRef: RefObject<HTMLDivElement | null>
}

const useInboxSelection = ({inbox, isWide, paneRef}: Input) => {
  const searchStr = useNotificationsSearchStr()
  const {displayedNotifications, selectedRowId, selectedBurst} = inbox
  const notificationIds = useMemo(
    () => displayedNotifications.map(({id}) => id),
    [displayedNotifications]
  )
  const navigate = useNavigate()
  const selectRow = (rowId: string, replace: boolean) =>
    navigate({
      to: '/notifications',
      search: (prev) => ({...prev, ...getSelectionSearch({kind: 'notification', id: rowId})}),
      replace
    })
  useNotificationHotkeys({
    rowIds: notificationIds,
    selectedId: selectedRowId,
    isWide,
    paneRef,
    selectRow
  })
  useFocusOpenedRowOnReturn(selectedRowId, isWide)
  useFocusBurstRowOnRegroup(selectedRowId, selectedBurst)
  return {
    selectedId: getSelectedNotificationId(searchStr),
    selectedWhatsNewEntryId: getSelectedWhatsNewEntryId(searchStr)
  }
}

export default useInboxSelection
