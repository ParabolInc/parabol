import {useCallback, useMemo, useState} from 'react'
import type {InboxNotification} from './useInboxNotifications'

const getUnreadIds = (notifications: readonly InboxNotification[]) =>
  notifications.flatMap(({id, status}) => (status === 'UNREAD' ? [id] : []))

const useHeldUnreadIds = (notifications: readonly InboxNotification[]) => {
  const [seenNotifications, setSeenNotifications] = useState(notifications)
  const [seenUnreadIds, setSeenUnreadIds] = useState<ReadonlySet<string>>(
    () => new Set(getUnreadIds(notifications))
  )
  const [isReleaseRequested, setIsReleaseRequested] = useState(false)
  if (notifications !== seenNotifications) {
    const unreadIds = getUnreadIds(notifications)
    setSeenNotifications(notifications)
    setSeenUnreadIds(new Set(isReleaseRequested ? unreadIds : [...seenUnreadIds, ...unreadIds]))
    if (isReleaseRequested) setIsReleaseRequested(false)
  }
  const heldUnreadIds = useMemo<ReadonlySet<string>>(
    () => (isReleaseRequested ? new Set(getUnreadIds(notifications)) : seenUnreadIds),
    [isReleaseRequested, notifications, seenUnreadIds]
  )
  const releaseHeldUnreadIds = useCallback(() => setIsReleaseRequested(true), [])
  return {heldUnreadIds, releaseHeldUnreadIds}
}

export default useHeldUnreadIds
