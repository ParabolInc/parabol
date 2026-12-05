import getPageRoleLabel from '../getPageRoleLabel'

test.each([
  ['owner', 'Full access'],
  ['editor', 'Can edit'],
  ['commenter', 'Can comment'],
  ['viewer', 'Can view']
] as const)('names each role as the sharing menu does: %s reads %s', (role, label) => {
  expect(getPageRoleLabel(role)).toBe(label)
})

test('a role the client does not know reads as Can view, as its verb reads as view', () => {
  expect(getPageRoleLabel('auditor' as never)).toBe('Can view')
})
