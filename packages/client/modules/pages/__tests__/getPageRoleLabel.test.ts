import {getPageRoleLabel} from '../getPageRoleLabel'
import {pageRoleOptions} from '../pageRoleOptions'

test.each([
  ['owner', 'Full access'],
  ['editor', 'Can edit'],
  ['commenter', 'Can comment'],
  ['viewer', 'Can view']
] as const)('names each role as the sharing menu does: %s reads %s', (role, label) => {
  expect(getPageRoleLabel(role)).toBe(label)
})

test('the sharing menu lists the roles from strongest to weakest', () => {
  expect(pageRoleOptions.map(({value}) => value)).toEqual([
    'owner',
    'editor',
    'commenter',
    'viewer'
  ])
})
