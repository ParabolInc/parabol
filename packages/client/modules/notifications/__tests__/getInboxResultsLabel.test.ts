import getInboxResultsLabel from '../getInboxResultsLabel'

test.each([
  [1, 'Ana', '1 result for “Ana”'],
  [3, 'Ana', '3 results for “Ana”'],
  [0, 'zz', '0 results for “zz”'],
  [2, '', '2 results'],
  [1, '', '1 result']
])('%i matches for %s read as %s', (count, query, label) => {
  expect(getInboxResultsLabel(count, query)).toBe(label)
})
