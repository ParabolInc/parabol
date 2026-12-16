import getNotificationRowMeta from '../getNotificationRowMeta'

test('names the time and the place', () => {
  expect(getNotificationRowMeta('2 hours ago', 'C Team')).toBe('2 hours ago · C Team')
})

test('names the time alone when there is no place', () => {
  expect(getNotificationRowMeta('2 hours ago', null)).toBe('2 hours ago')
})

test('treats an empty place as no place', () => {
  expect(getNotificationRowMeta('Nov 22', '')).toBe('Nov 22')
})
