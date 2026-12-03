import {useEffect} from 'react'
import type {NotificationStatusEnum} from '../../../__generated__/useSetNotificationStatusMutation.graphql'
import useEventCallback from '../../../hooks/useEventCallback'
import useSetNotificationStatusMutation from '../../../mutations/useSetNotificationStatusMutation'

export const READ_DWELL_MS = 300

interface ShownNotification {
  id: string
  status: NotificationStatusEnum
}

const useMarkReadAfterDwell = (notification: ShownNotification | null) => {
  const [execute] = useSetNotificationStatusMutation()
  const markRead = useEventCallback((notificationId: string) =>
    execute({variables: {notificationId, status: 'READ'}})
  )
  const notificationId = notification?.id
  const isUnread = notification?.status === 'UNREAD'
  useEffect(() => {
    if (!notificationId || !isUnread) return
    const timeoutId = setTimeout(() => markRead(notificationId), READ_DWELL_MS)
    return () => clearTimeout(timeoutId)
  }, [notificationId, isUnread, markRead])
}

export default useMarkReadAfterDwell
