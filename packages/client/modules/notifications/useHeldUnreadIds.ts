import {useCallback, useMemo, useState} from 'react'
import type {InboxNotification} from './useInboxNotifications'

const getOpenedUnreadId = (
  notifications: readonly InboxNotification[],
  selectedId: string | null
) =>
  notifications.some(({id, status}) => id === selectedId && status === 'UNREAD') ? selectedId : null

const useHeldUnreadIds = (
  notifications: readonly InboxNotification[],
  selectedId: string | null
) => {
  const openedUnreadId = getOpenedUnreadId(notifications, selectedId)
  const [openedUnreadIds, setOpenedUnreadIds] = useState<ReadonlySet<string>>(() => new Set())
  const [releasedIds, setReleasedIds] = useState<ReadonlySet<string>>(() => new Set())
  if (openedUnreadId && !openedUnreadIds.has(openedUnreadId)) {
    setOpenedUnreadIds(new Set([...openedUnreadIds, openedUnreadId]))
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
