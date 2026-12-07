import getNotificationRowMeta from '../getNotificationRowMeta'

const now = Date.parse('2026-12-03T12:00:00.000Z')
const twoHoursAgo = '2026-12-03T10:00:00.000Z'

test('names the time and the place', () => {
  expect(getNotificationRowMeta(twoHoursAgo, 'C Team', now)).toBe('2 hours ago · C Team')
})

test('names the time alone when there is no place', () => {
  expect(getNotificationRowMeta(twoHoursAgo, null, now)).toBe('2 hours ago')
})

test('treats an empty place as no place', () => {
  expect(getNotificationRowMeta(twoHoursAgo, '', now)).toBe('2 hours ago')
})
