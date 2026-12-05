import getNotificationsArrivalKey from '../getNotificationsArrivalKey'

test('a carried arrival key wins over the entry’s own', () => {
  expect(
    getNotificationsArrivalKey({__TSR_key: 'k2', __TSR_index: 0, notificationsArrivalKey: 'k1'})
  ).toBe('k1')
})

test('an entry with no carried key is its own arrival', () => {
  expect(getNotificationsArrivalKey({__TSR_key: 'k1', __TSR_index: 0})).toBe('k1')
})

test('an older entry with only a key is its own arrival', () => {
  expect(getNotificationsArrivalKey({key: 'legacy1', __TSR_index: 0})).toBe('legacy1')
})

test('an entry with no key has none', () => {
  expect(getNotificationsArrivalKey({__TSR_index: 0})).toBeUndefined()
})
