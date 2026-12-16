import type {InboxNotification} from './useInboxNotifications'

const getInboxRowNotificationIds = ({
  id,
  burst
}: Pick<InboxNotification, 'id' | 'burst'>): readonly string[] => burst?.notificationIds ?? [id]

export default getInboxRowNotificationIds
