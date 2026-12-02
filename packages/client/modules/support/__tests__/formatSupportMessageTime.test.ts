import formatSupportMessageTime from '../formatSupportMessageTime'

test.each([
  [new Date(2026, 10, 30, 9, 5), '9:05 AM'],
  [new Date(2026, 10, 30, 14, 40), '2:40 PM'],
  [new Date(2026, 10, 30, 0, 0), '12:00 AM']
])('a message at %s reads %s', (date, label) => {
  expect(formatSupportMessageTime(date.toISOString())).toBe(label)
})
