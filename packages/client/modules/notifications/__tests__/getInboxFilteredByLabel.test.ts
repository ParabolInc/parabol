import getInboxFilteredByLabel from '../getInboxFilteredByLabel'

test('names the search in quotes', () => {
  expect(getInboxFilteredByLabel({query: 'Ana'})).toBe('Filtered by “Ana”')
})
