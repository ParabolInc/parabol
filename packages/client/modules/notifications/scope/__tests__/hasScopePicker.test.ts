import hasScopePicker from '../hasScopePicker'

const acmeOption = {id: 'o1', name: 'Acme'}
const globexOption = {id: 'o2', name: 'Globex'}

test('Team and Page always have a picker, even with nothing to pick', () => {
  expect(hasScopePicker('team', [])).toBe(true)
  expect(hasScopePicker('page', [])).toBe(true)
})

test('Organization has a picker only with two or more organizations', () => {
  expect(hasScopePicker('organization', [])).toBe(false)
  expect(hasScopePicker('organization', [acmeOption])).toBe(false)
  expect(hasScopePicker('organization', [acmeOption, globexOption])).toBe(true)
})
