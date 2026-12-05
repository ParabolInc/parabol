import type {NotificationStatusEnum} from '../../__generated__/useInboxNotifications_viewer.graphql'
import type {NotificationBurst} from './groupNotificationBursts'

export interface NotificationWithStatus {
  id: string
  status: NotificationStatusEnum
}

const getUnreadNotificationIds = (
  {id, status}: NotificationWithStatus,
  burst: NotificationBurst | null | undefined
): readonly string[] => {
  if (burst) return burst.unreadIds
  return status === 'UNREAD' ? [id] : []
}

export default getUnreadNotificationIds
