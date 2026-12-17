import type {ScopeOptionsByKind} from '../../scope/ScopeFilterValue'
import getHistoryShowScope from '../getHistoryShowScope'

const withOrgs = (...orgIds: string[]): ScopeOptionsByKind => ({
  organization: orgIds.map((id) => ({id, name: id})),
  team: [{id: 't1', name: 'Alpha'}],
  page: []
})

test('a picked team or org is the scope the menu filters', () => {
  expect(getHistoryShowScope({kind: 'team', id: 't1'}, withOrgs('o1', 'o2'))).toEqual({
    kind: 'team',
    id: 't1'
  })
  expect(getHistoryShowScope({kind: 'organization', id: 'o2'}, withOrgs('o1', 'o2'))).toEqual({
    kind: 'organization',
    id: 'o2'
  })
})

test('the Org pill alone means the only org when there is exactly one', () => {
  expect(getHistoryShowScope({kind: 'organization', id: null}, withOrgs('o1'))).toEqual({
    kind: 'organization',
    id: 'o1'
  })
  expect(getHistoryShowScope({kind: 'organization', id: null}, withOrgs('o1', 'o2'))).toBeNull()
  expect(getHistoryShowScope({kind: 'organization', id: null}, withOrgs())).toBeNull()
})

test('All, Support, a Page and an unpicked team get no menu', () => {
  expect(getHistoryShowScope({kind: 'all'}, withOrgs('o1'))).toBeNull()
  expect(getHistoryShowScope({kind: 'support'}, withOrgs('o1'))).toBeNull()
  expect(getHistoryShowScope({kind: 'page', id: 'p1'}, withOrgs('o1'))).toBeNull()
  expect(getHistoryShowScope({kind: 'team', id: null}, withOrgs('o1'))).toBeNull()
})
