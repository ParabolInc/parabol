import getPageRoleVerb from '../getPageRoleVerb'

test.each([
  ['owner', 'edit'],
  ['editor', 'edit'],
  ['commenter', 'comment on'],
  ['viewer', 'view']
] as const)('the role %s reads as %s', (role, verb) => {
  expect(getPageRoleVerb(role)).toBe(verb)
})

test('a role the client does not know reads as view', () => {
  expect(getPageRoleVerb('auditor' as never)).toBe('view')
})
