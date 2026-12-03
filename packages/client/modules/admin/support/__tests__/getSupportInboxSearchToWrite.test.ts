import getSupportInboxSearchToWrite from '../getSupportInboxSearchToWrite'

test.each([
  ['typing acme, once debounced, writes acme', 'acme', 'acme', '', 'acme'],
  ['a trailing space on the search in the URL writes nothing', 'acme ', 'acme ', 'acme', null],
  ['only spaces with no search in the URL writes nothing', '   ', '   ', '', null],
  ['only spaces over a search in the URL clears it', '   ', '   ', 'acme', undefined],
  ['a debounced value that lags the box writes nothing', 'acme', 'acm', '', null]
])('%s', (_case, searchInput, debouncedSearch, routeSearch, searchToWrite) => {
  expect(getSupportInboxSearchToWrite({searchInput, debouncedSearch, routeSearch})).toBe(
    searchToWrite
  )
})
