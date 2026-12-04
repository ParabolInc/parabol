import getTeamHealthClosesAt from '../getTeamHealthClosesAt'

test('names the closing weekday and time, or says soon', () => {
  expect(getTeamHealthClosesAt('2026-12-08T17:00:00')).toBe('Tue 5:00 PM')
  expect(getTeamHealthClosesAt(null)).toBe('soon')
})
