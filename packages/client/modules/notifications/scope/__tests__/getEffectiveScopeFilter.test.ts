import getEffectiveScopeFilter from '../getEffectiveScopeFilter'
import type {ScopeFilterValue, ScopeOptionsByKind} from '../ScopeFilterValue'

const scopeOptionsByKind: ScopeOptionsByKind = {
  organization: [{id: 'o1', name: 'Acme'}],
  team: [{id: 't1', name: 'C Team'}],
  page: []
}

test('an id no option names reads as every one of that kind', () => {
  expect(getEffectiveScopeFilter({kind: 'team', id: 'gone'}, scopeOptionsByKind)).toEqual({
    kind: 'team',
    id: null
  })
  expect(getEffectiveScopeFilter({kind: 'team', id: 'o1'}, scopeOptionsByKind)).toEqual({
    kind: 'team',
    id: null
  })
  expect(getEffectiveScopeFilter({kind: 'page', id: 'page:1'}, scopeOptionsByKind)).toEqual({
    kind: 'page',
    id: null
  })
})

test('a known id is kept', () => {
  const pickedTeam: ScopeFilterValue = {kind: 'team', id: 't1'}
  expect(getEffectiveScopeFilter(pickedTeam, scopeOptionsByKind)).toBe(pickedTeam)
})

test('All and a kind with nothing picked are kept', () => {
  const everyScope: ScopeFilterValue = {kind: 'all'}
  const everyOrganization: ScopeFilterValue = {kind: 'organization', id: null}
  expect(getEffectiveScopeFilter(everyScope, scopeOptionsByKind)).toBe(everyScope)
  expect(getEffectiveScopeFilter(everyOrganization, scopeOptionsByKind)).toBe(everyOrganization)
})
