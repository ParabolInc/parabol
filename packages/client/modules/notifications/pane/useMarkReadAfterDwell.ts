import {useEffect, useRef} from 'react'
import type {NotificationStatusEnum} from '../../../__generated__/useSetNotificationStatusMutation.graphql'
import useEventCallback from '../../../hooks/useEventCallback'
import useIsPageVisible from '../../../hooks/useIsPageVisible'
import useSetNotificationStatusMutation from '../../../mutations/useSetNotificationStatusMutation'

export const READ_DWELL_MS = 300

interface ShownNotification {
  id: string
  status: NotificationStatusEnum
}

const useMarkReadAfterDwell = (notification: ShownNotification | null) => {
  const [execute] = useSetNotificationStatusMutation()
  const markedIdRef = useRef<string | null>(null)
  const markRead = useEventCallback((notificationId: string) => {
    markedIdRef.current = notificationId
    execute({variables: {notificationId, status: 'READ'}})
  })
  const isPageVisible = useIsPageVisible()
  const notificationId = notification?.id
  const isUnread = notification?.status === 'UNREAD'
  useEffect(() => {
    if (!notificationId || !isUnread || !isPageVisible) return
    if (markedIdRef.current === notificationId) return
    const timeoutId = setTimeout(() => markRead(notificationId), READ_DWELL_MS)
    return () => clearTimeout(timeoutId)
  }, [notificationId, isUnread, isPageVisible, markRead])
}

export default useMarkReadAfterDwell
