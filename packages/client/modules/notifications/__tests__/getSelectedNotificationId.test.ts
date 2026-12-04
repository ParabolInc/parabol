import getSelectedNotificationId from '../getSelectedNotificationId'

test('reads the notification id from the search string', () => {
  expect(getSelectedNotificationId('?notification=n1')).toBe('n1')
})

test('reads it beside other search params', () => {
  expect(getSelectedNotificationId('?tab=inbox&notification=n1')).toBe('n1')
})

test('reads a search string without its question mark', () => {
  expect(getSelectedNotificationId('notification=n1')).toBe('n1')
})

test('reads an id that needs decoding', () => {
  expect(getSelectedNotificationId('?notification=notification%3A1')).toBe('notification:1')
})

test('selects nothing when the param is empty', () => {
  expect(getSelectedNotificationId('?notification=')).toBeNull()
})

test('selects nothing when the param is missing', () => {
  expect(getSelectedNotificationId('?tab=inbox')).toBeNull()
})

test('selects nothing from an empty search string', () => {
  expect(getSelectedNotificationId('')).toBeNull()
})
