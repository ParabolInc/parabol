import {useEffect, useRef} from 'react'
import type {NotificationStatusEnum} from '../../../__generated__/useSetNotificationStatusMutation.graphql'
import useEventCallback from '../../../hooks/useEventCallback'
import useIsPageVisible from '../../../hooks/useIsPageVisible'
import useSetNotificationStatusMutation from '../../../mutations/useSetNotificationStatusMutation'
import type {NotificationBurst} from '../groupNotificationBursts'

export const READ_DWELL_MS = 300

interface ShownNotification {
  id: string
  status: NotificationStatusEnum
}

const getShownUnreadIds = (
  notification: ShownNotification | null,
  burst: NotificationBurst | null | undefined
): readonly string[] => {
  if (!notification) return []
  if (burst) return burst.unreadIds
  return notification.status === 'UNREAD' ? [notification.id] : []
}

const useMarkReadAfterDwell = (
  notification: ShownNotification | null,
  burst?: NotificationBurst | null
) => {
  const [execute] = useSetNotificationStatusMutation()
  const sentIdsRef = useRef<ReadonlySet<string>>(new Set())
  const unreadIds = getShownUnreadIds(notification, burst)
  const markUnsentRead = useEventCallback(() => {
    const unsentIds = unreadIds.filter((id) => !sentIdsRef.current.has(id))
    const [notificationId] = unsentIds
    if (!notificationId) return
    sentIdsRef.current = new Set([...sentIdsRef.current, ...unsentIds])
    execute({
      variables: burst
        ? {notificationIds: unsentIds, status: 'READ'}
        : {notificationId, status: 'READ'}
    })
  })
  const isPageVisible = useIsPageVisible()
  const unreadIdsKey = unreadIds.join('\n')
  useEffect(() => {
    if (!unreadIdsKey || !isPageVisible) return
    const timeoutId = setTimeout(markUnsentRead, READ_DWELL_MS)
    return () => clearTimeout(timeoutId)
  }, [unreadIdsKey, isPageVisible, markUnsentRead])
}

export default useMarkReadAfterDwell
