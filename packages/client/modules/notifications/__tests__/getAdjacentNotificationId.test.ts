import getAdjacentNotificationId from '../getAdjacentNotificationId'

const inboxIds = ['a', 'b', 'c']

test('moves down to the older notification', () => {
  expect(getAdjacentNotificationId(inboxIds, 'b', 1)).toBe('c')
})

test('moves up to the newer notification', () => {
  expect(getAdjacentNotificationId(inboxIds, 'b', -1)).toBe('a')
})

test('stays put at either end', () => {
  expect(getAdjacentNotificationId(inboxIds, 'c', 1)).toBe('c')
  expect(getAdjacentNotificationId(inboxIds, 'a', -1)).toBe('a')
})

test.each([1, -1] as const)(
  'selects the first notification when nothing is selected (step %d)',
  (step) => {
    expect(getAdjacentNotificationId(inboxIds, null, step)).toBe('a')
  }
)

test('selects nothing in an empty Inbox', () => {
  expect(getAdjacentNotificationId([], null, 1)).toBeNull()
  expect(getAdjacentNotificationId([], 'a', -1)).toBeNull()
})

test.each([1, -1] as const)(
  'selects the first notification when the selection is in no row (step %d)',
  (step) => {
    expect(getAdjacentNotificationId(inboxIds, 'older', step)).toBe('a')
  }
)
