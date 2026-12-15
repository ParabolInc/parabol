import getIsNewActivityEnabled from '../getIsNewActivityEnabled'

test('is off before the viewer has loaded', () => {
  expect(getIsNewActivityEnabled(undefined)).toBe(false)
  expect(getIsNewActivityEnabled(null)).toBe(false)
})

test('is off for a viewer with no organizations', () => {
  expect(getIsNewActivityEnabled([])).toBe(false)
})

test('is off when none of the organizations has it', () => {
  expect(
    getIsNewActivityEnabled([{isNewActivityEnabled: false}, {isNewActivityEnabled: false}])
  ).toBe(false)
})

test('is on when any one organization has it', () => {
  expect(
    getIsNewActivityEnabled([{isNewActivityEnabled: false}, {isNewActivityEnabled: true}])
  ).toBe(true)
})
