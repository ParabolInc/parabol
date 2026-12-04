import getIsNotificationsEnabled from '../getIsNotificationsEnabled'

test('is off before the viewer has loaded', () => {
  expect(getIsNotificationsEnabled(undefined)).toBe(false)
  expect(getIsNotificationsEnabled(null)).toBe(false)
})

test('is off for a viewer with no organizations', () => {
  expect(getIsNotificationsEnabled([])).toBe(false)
})

test('is off when none of the organizations has it', () => {
  expect(
    getIsNotificationsEnabled([{isNotificationsEnabled: false}, {isNotificationsEnabled: false}])
  ).toBe(false)
})

test('is on when any one organization has it', () => {
  expect(
    getIsNotificationsEnabled([{isNotificationsEnabled: false}, {isNotificationsEnabled: true}])
  ).toBe(true)
})
