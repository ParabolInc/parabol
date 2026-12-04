import getInboxFilteredByLabel from '../getInboxFilteredByLabel'

test('names the search in quotes', () => {
  expect(getInboxFilteredByLabel({query: 'Ana', scope: {kind: 'all'}}, null)).toBe(
    'Filtered by “Ana”'
  )
})

test('names the picked scope before the search', () => {
  expect(getInboxFilteredByLabel({query: 'Ana', scope: {kind: 'team', id: 't1'}}, 'C Team')).toBe(
    'Filtered by Team: C Team · “Ana”'
  )
})

test('names a kind with nothing picked by the kind alone', () => {
  expect(getInboxFilteredByLabel({query: '', scope: {kind: 'organization', id: null}}, null)).toBe(
    'Filtered by Organization'
  )
})

test('names a picked Page with no search', () => {
  expect(getInboxFilteredByLabel({query: '', scope: {kind: 'page', id: 'page:1'}}, 'Roadmap')).toBe(
    'Filtered by Page: Roadmap'
  )
})
