import makeInboxNotification from '../../__tests__/makeInboxNotification'
import type {ScopeOptionsByKind} from '../../scope/ScopeFilterValue'
import getHistoryPickedScopeName from '../getHistoryPickedScopeName'
import type {HistoryRow} from '../HistoryRow'

const scopeOptionsByKind: ScopeOptionsByKind = {
  organization: [{id: 'o1', name: 'Acme'}],
  team: [{id: 't1', name: 'Platform', group: 'Your teams'}],
  page: [{id: 'p1', name: 'Roadmap'}]
}

const pageNotificationRow: HistoryRow = {
  ...makeInboxNotification('n1', 'READ', {
    scope: {kind: 'page', option: {id: 'p9', name: 'Old plans'}}
  }),
  kind: 'notification'
}

test('the picked name comes from the options', () => {
  expect(getHistoryPickedScopeName({kind: 'team', id: 't1'}, scopeOptionsByKind, [])).toBe(
    'Platform'
  )
})

test('a Page the options miss takes its name from a loaded row about it', () => {
  expect(
    getHistoryPickedScopeName({kind: 'page', id: 'p9'}, scopeOptionsByKind, [pageNotificationRow])
  ).toBe('Old plans')
})

test('a row about another kind with the same id does not name it', () => {
  expect(
    getHistoryPickedScopeName({kind: 'team', id: 'p9'}, scopeOptionsByKind, [pageNotificationRow])
  ).toBeNull()
})

test('an id in neither has no name, and nothing picked has no name', () => {
  expect(getHistoryPickedScopeName({kind: 'page', id: 'p404'}, scopeOptionsByKind, [])).toBeNull()
  expect(getHistoryPickedScopeName({kind: 'page', id: null}, scopeOptionsByKind, [])).toBeNull()
  expect(getHistoryPickedScopeName({kind: 'all'}, scopeOptionsByKind, [])).toBeNull()
})
