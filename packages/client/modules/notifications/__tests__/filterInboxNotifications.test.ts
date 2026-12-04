import type {NotificationListRow_notification$key} from '../../../__generated__/NotificationListRow_notification.graphql'
import filterInboxNotifications from '../filterInboxNotifications'
import type {InboxNotification} from '../useInboxNotifications'

const makeNotification = (id: string, searchText: string): InboxNotification => ({
  id,
  status: 'UNREAD',
  searchText,
  notificationRef: {id} as unknown as NotificationListRow_notification$key
})

const notifications = [
  makeNotification('a', 'Ana Lopez\nC Team'),
  makeNotification('b', 'Sam Kim\nC Team'),
  makeNotification('c', 'Riley Chen\nRoadmap\nana@acme.co')
]

const idsOf = (shownNotifications: readonly InboxNotification[]) =>
  shownNotifications.map(({id}) => id)

test('matches any name in any letter case and keeps list order', () => {
  expect(idsOf(filterInboxNotifications(notifications, {query: 'ana'}))).toEqual(['a', 'c'])
  expect(idsOf(filterInboxNotifications(notifications, {query: 'ROADMAP'}))).toEqual(['c'])
  expect(idsOf(filterInboxNotifications(notifications, {query: 'c team'}))).toEqual(['a', 'b'])
})

test('a blank query keeps every notification', () => {
  expect(filterInboxNotifications(notifications, {query: ''})).toBe(notifications)
})

test('a query can’t span two names', () => {
  expect(filterInboxNotifications(notifications, {query: 'lopez c team'})).toEqual([])
})

test('a query that names nothing shown matches nothing', () => {
  expect(filterInboxNotifications(notifications, {query: 'zebra'})).toEqual([])
})
