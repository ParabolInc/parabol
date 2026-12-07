import makeInboxNotification from '../../__tests__/makeInboxNotification'
import getHistoryPickedScopeName from '../getHistoryPickedScopeName'
import type {HistoryRow} from '../HistoryRow'

const pageNotificationRow: HistoryRow = {
  ...makeInboxNotification('n1', 'READ', {
    scope: {kind: 'page', option: {id: 'p9', name: 'Old plans'}}
  }),
  kind: 'notification'
}

test('a picked id takes its name from a loaded row about it', () => {
  expect(getHistoryPickedScopeName({kind: 'page', id: 'p9'}, [pageNotificationRow])).toBe(
    'Old plans'
  )
})

test('a row about another kind with the same id does not name it', () => {
  expect(getHistoryPickedScopeName({kind: 'team', id: 'p9'}, [pageNotificationRow])).toBeNull()
})

test('an id no row knows has no name, and nothing picked has no name', () => {
  expect(getHistoryPickedScopeName({kind: 'page', id: 'p404'}, [pageNotificationRow])).toBeNull()
  expect(getHistoryPickedScopeName({kind: 'page', id: 'p9'}, [])).toBeNull()
  expect(getHistoryPickedScopeName({kind: 'page', id: null}, [pageNotificationRow])).toBeNull()
  expect(getHistoryPickedScopeName({kind: 'all'}, [pageNotificationRow])).toBeNull()
})
