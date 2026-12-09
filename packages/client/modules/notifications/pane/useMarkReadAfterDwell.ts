import {useRef} from 'react'
import useSetNotificationStatusMutation from '../../../mutations/useSetNotificationStatusMutation'
import getUnreadNotificationIds, {type NotificationWithStatus} from '../getUnreadNotificationIds'
import type {NotificationBurst} from '../groupNotificationBursts'
import useVisibleDwell from './useVisibleDwell'

export {READ_DWELL_MS} from './useVisibleDwell'

const useMarkReadAfterDwell = (
  notification: NotificationWithStatus | null,
  burst?: NotificationBurst | null
) => {
  const [execute] = useSetNotificationStatusMutation()
  const sentIdsRef = useRef<ReadonlySet<string>>(new Set())
  const unreadIds = notification ? getUnreadNotificationIds(notification, burst) : []
  useVisibleDwell(unreadIds.join('\n'), () => {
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
}

export default useMarkReadAfterDwell
