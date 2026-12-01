import getPickCheckedState from '../getPickCheckedState'

test('a box is clear with nothing picked, checked with everything picked, and mixed between', () => {
  expect(getPickCheckedState(0, 3)).toBe(false)
  expect(getPickCheckedState(3, 3)).toBe(true)
  expect(getPickCheckedState(1, 3)).toBe('indeterminate')
  expect(getPickCheckedState(0, 0)).toBe(false)
})
