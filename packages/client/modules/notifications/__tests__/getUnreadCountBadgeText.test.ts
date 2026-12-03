import getUnreadCountBadgeText from '../getUnreadCountBadgeText'

test.each([
  [1, '1'],
  [99, '99'],
  [100, '99+'],
  [522, '99+']
])('an unread count of %i reads %s', (unreadCount, expectedText) => {
  expect(getUnreadCountBadgeText(unreadCount)).toBe(expectedText)
})
