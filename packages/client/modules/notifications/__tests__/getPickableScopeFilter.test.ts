import getPickableScopeFilter from '../getPickableScopeFilter'
import type {ScopeFilterValue, ScopeOptionsByKind} from '../scope/ScopeFilterValue'

const acmeOption = {id: 'o1', name: 'Acme'}
const globexOption = {id: 'o2', name: 'Globex'}
const optionsWithOneOrganization: ScopeOptionsByKind = {
  organization: [acmeOption],
  team: [{id: 't1', name: 'C Team'}],
  page: [{id: 'page:1', name: 'Roadmap'}]
}
const optionsWithTwoOrganizations: ScopeOptionsByKind = {
  ...optionsWithOneOrganization,
  organization: [acmeOption, globexOption]
}

test('a typed organization with one organization reads as every organization', () => {
  expect(
    getPickableScopeFilter({kind: 'organization', id: 'o1'}, optionsWithOneOrganization)
  ).toEqual({kind: 'organization', id: null})
  expect(
    getPickableScopeFilter(
      {kind: 'organization', id: 'o1'},
      {...optionsWithOneOrganization, organization: []}
    )
  ).toEqual({kind: 'organization', id: null})
})

test('a typed organization with two organizations is kept', () => {
  const pickedOrganization: ScopeFilterValue = {kind: 'organization', id: 'o2'}
  expect(getPickableScopeFilter(pickedOrganization, optionsWithTwoOrganizations)).toBe(
    pickedOrganization
  )
})

test('a team or Page no option names reads as every one of that kind', () => {
  expect(getPickableScopeFilter({kind: 'team', id: 'gone'}, optionsWithOneOrganization)).toEqual({
    kind: 'team',
    id: null
  })
  expect(getPickableScopeFilter({kind: 'page', id: 'page:9'}, optionsWithOneOrganization)).toEqual({
    kind: 'page',
    id: null
  })
})

test('a picked team and All are kept', () => {
  const pickedTeam: ScopeFilterValue = {kind: 'team', id: 't1'}
  const everyScope: ScopeFilterValue = {kind: 'all'}
  expect(getPickableScopeFilter(pickedTeam, optionsWithOneOrganization)).toBe(pickedTeam)
  expect(getPickableScopeFilter(everyScope, optionsWithOneOrganization)).toBe(everyScope)
})
