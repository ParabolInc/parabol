import isMeetingEndingSoon from '../isMeetingEndingSoon'

test('a running meeting with an end date is ending soon', () => {
  expect(isMeetingEndingSoon({autoEndsAt: '2027-01-02T09:00:00.000Z', endedAt: null})).toBe(true)
})

test('a meeting without an end date is not', () => {
  expect(isMeetingEndingSoon({autoEndsAt: null, endedAt: null})).toBe(false)
})

test.each([
  ['Parabol ended it on its date', '2027-01-02T09:05:00.000Z'],
  ['someone ended it before its date', '2027-01-01T09:00:00.000Z']
])('a meeting that has ended is not, whether %s', (_label, endedAt) => {
  expect(isMeetingEndingSoon({autoEndsAt: '2027-01-02T09:00:00.000Z', endedAt})).toBe(false)
})
