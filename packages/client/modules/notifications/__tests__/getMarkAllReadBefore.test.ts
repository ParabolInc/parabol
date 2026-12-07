import getMarkAllReadBefore from '../getMarkAllReadBefore'

test('one millisecond after the newest loaded notification', () => {
  expect(
    getMarkAllReadBefore('2026-12-03T10:00:00.123Z', new Date('2026-12-03T12:00:00.000Z'))
  ).toBe('2026-12-03T10:00:00.124Z')
})

test('the current time when nothing is loaded', () => {
  expect(getMarkAllReadBefore(null, new Date('2026-12-03T12:00:00.000Z'))).toBe(
    '2026-12-03T12:00:00.000Z'
  )
})
