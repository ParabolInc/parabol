import getInboxSupportCounts from '../getInboxSupportCounts'
import makeInboxSupportThread from './makeInboxSupportThread'

test('sums the unread messages over every conversation', () => {
  expect(
    getInboxSupportCounts([
      makeInboxSupportThread('supportThread:open', {unreadCount: 2}),
      makeInboxSupportThread('supportThread:seen'),
      makeInboxSupportThread('supportThread:resolved', {isOpen: false, unreadCount: 1})
    ])
  ).toEqual({unreadSupportMessageCount: 3, hasUnreadSupportThread: true})
})

test('nothing unread when every conversation is seen', () => {
  expect(getInboxSupportCounts([makeInboxSupportThread('supportThread:seen')])).toEqual({
    unreadSupportMessageCount: 0,
    hasUnreadSupportThread: false
  })
  expect(getInboxSupportCounts([])).toEqual({
    unreadSupportMessageCount: 0,
    hasUnreadSupportThread: false
  })
})
