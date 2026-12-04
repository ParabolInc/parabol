import type {NotificationStatusEnum} from '../../__generated__/useInboxNotifications_viewer.graphql'

const getNewestUnreadNotificationId = (
  notifications: readonly {id: string; status: NotificationStatusEnum}[]
) => notifications.find(({status}) => status === 'UNREAD')?.id ?? null

export default getNewestUnreadNotificationId
