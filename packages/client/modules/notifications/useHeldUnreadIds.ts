import {useCallback, useMemo, useState} from 'react'
import type {InboxNotification} from './useInboxNotifications'

const getUnreadIds = (notifications: readonly InboxNotification[]) =>
  notifications.flatMap(({id, status}) => (status === 'UNREAD' ? [id] : []))

const useHeldUnreadIds = (notifications: readonly InboxNotification[]) => {
  const [seenNotifications, setSeenNotifications] = useState(notifications)
  const [seenUnreadIds, setSeenUnreadIds] = useState<ReadonlySet<string>>(
    () => new Set(getUnreadIds(notifications))
  )
  const [releasedIds, setReleasedIds] = useState<ReadonlySet<string>>(() => new Set())
  if (notifications !== seenNotifications) {
    setSeenNotifications(notifications)
    setSeenUnreadIds(new Set([...seenUnreadIds, ...getUnreadIds(notifications)]))
  }
  const heldUnreadIds = useMemo<ReadonlySet<string>>(
    () => new Set([...seenUnreadIds].filter((id) => !releasedIds.has(id))),
    [seenUnreadIds, releasedIds]
  )
  const releaseHeldUnreadIds = useCallback((notificationIds: readonly string[]) => {
    setReleasedIds((previousReleasedIds) => new Set([...previousReleasedIds, ...notificationIds]))
  }, [])
  return {heldUnreadIds, releaseHeldUnreadIds}
}

export default useHeldUnreadIds
