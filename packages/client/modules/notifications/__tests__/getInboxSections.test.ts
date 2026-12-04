import type {NotificationListRow_notification$key} from '../../../__generated__/NotificationListRow_notification.graphql'
import type {NotificationStatusEnum} from '../../../__generated__/useInboxNotifications_viewer.graphql'
import getInboxSections from '../getInboxSections'
import type {InboxNotification} from '../useInboxNotifications'

const makeNotification = (id: string, status: NotificationStatusEnum): InboxNotification => ({
  id,
  status,
  searchText: '',
  notificationRef: {id} as unknown as NotificationListRow_notification$key
})

test('puts unread and held notifications first and the rest after, each in list order', () => {
  const sections = getInboxSections(
    [
      makeNotification('r1', 'READ'),
      makeNotification('u1', 'UNREAD'),
      makeNotification('h1', 'READ'),
      makeNotification('r2', 'CLICKED'),
      makeNotification('u2', 'UNREAD')
    ],
    new Set(['h1'])
  )
  expect(sections.unread.map(({id}) => id)).toEqual(['u1', 'h1', 'u2'])
  expect(sections.read.map(({id}) => id)).toEqual(['r1', 'r2'])
})
