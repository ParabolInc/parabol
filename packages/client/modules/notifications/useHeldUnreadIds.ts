import {useCallback, useMemo, useState} from 'react'
import getInboxRowNotificationIds from './getInboxRowNotificationIds'
import type {InboxNotification} from './useInboxNotifications'

type HoldableInboxRow = Pick<InboxNotification, 'id' | 'status' | 'burst'>

const getOpenedUnreadIds = (
  inboxRows: readonly HoldableInboxRow[],
  selectedRowId: string | null
) => {
  const openedRow = inboxRows.find(({id}) => id === selectedRowId)
  return openedRow?.status === 'UNREAD' ? getInboxRowNotificationIds(openedRow) : []
}

const useHeldUnreadIds = (inboxRows: readonly HoldableInboxRow[], selectedRowId: string | null) => {
  const [openedUnreadIds, setOpenedUnreadIds] = useState<ReadonlySet<string>>(() => new Set())
  const [releasedIds, setReleasedIds] = useState<ReadonlySet<string>>(() => new Set())
  const newlyOpenedUnreadIds = getOpenedUnreadIds(inboxRows, selectedRowId).filter(
    (id) => !openedUnreadIds.has(id)
  )
  if (newlyOpenedUnreadIds.length > 0) {
    setOpenedUnreadIds(new Set([...openedUnreadIds, ...newlyOpenedUnreadIds]))
  }
  const heldUnreadIds = useMemo<ReadonlySet<string>>(
    () => new Set([...openedUnreadIds].filter((id) => !releasedIds.has(id))),
    [openedUnreadIds, releasedIds]
  )
  const releaseHeldUnreadIds = useCallback((notificationIds: readonly string[]) => {
    setReleasedIds((previousReleasedIds) => new Set([...previousReleasedIds, ...notificationIds]))
  }, [])
  return {heldUnreadIds, releaseHeldUnreadIds}
}

export default useHeldUnreadIds
