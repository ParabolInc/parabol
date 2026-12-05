import type {NotificationListRow_notification$key} from '../../../__generated__/NotificationListRow_notification.graphql'
import type {NotificationStatusEnum} from '../../../__generated__/useInboxNotifications_viewer.graphql'
import type {InboxNotification} from '../useInboxNotifications'

const makeInboxNotification = (
  id: string,
  status: NotificationStatusEnum = 'UNREAD',
  overrides: Partial<Omit<InboxNotification, 'id' | 'status'>> = {}
): InboxNotification => ({
  id,
  status,
  createdAt: '2026-12-04T10:00:00.000Z',
  searchText: '',
  scope: null,
  burstCandidate: null,
  burst: null,
  notificationRef: {id} as unknown as NotificationListRow_notification$key,
  ...overrides
})

export default makeInboxNotification
