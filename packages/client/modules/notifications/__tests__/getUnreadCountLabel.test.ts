import getUnreadCountLabel from '../getUnreadCountLabel'

test.each([
  [1, '1 unread'],
  [522, '522 unread']
])('an unread count of %i reads %s', (unreadCount, expectedLabel) => {
  expect(getUnreadCountLabel(unreadCount)).toBe(expectedLabel)
})
