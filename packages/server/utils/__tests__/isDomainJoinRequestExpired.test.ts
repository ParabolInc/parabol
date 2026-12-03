import isDomainJoinRequestExpired from '../isDomainJoinRequestExpired'

const now = new Date('2026-12-02T12:00:00.000Z')

test('A request with no expiry is expired', () => {
  expect(isDomainJoinRequestExpired({expiresAt: null}, now)).toBe(true)
})

test('A request expiring exactly now is expired', () => {
  expect(isDomainJoinRequestExpired({expiresAt: new Date(now)}, now)).toBe(true)
})

test('A request expiring one millisecond from now is not expired', () => {
  expect(isDomainJoinRequestExpired({expiresAt: new Date(now.getTime() + 1)}, now)).toBe(false)
})
