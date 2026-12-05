import getPageAccessGrantedLabel from '../getPageAccessGrantedLabel'

test.each([
  ['viewer', 'Granted view'],
  ['commenter', 'Granted comment'],
  ['editor', 'Granted edit'],
  ['owner', 'Granted full access']
] as const)('a requester given %s reads %s', (role, grantedLabel) => {
  expect(getPageAccessGrantedLabel(role)).toBe(grantedLabel)
})
