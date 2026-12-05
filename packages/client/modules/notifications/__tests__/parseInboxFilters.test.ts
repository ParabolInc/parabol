import parseInboxFilters from '../parseInboxFilters'

const everyScope = {kind: 'all'}

test('reads the trimmed q', () => {
  expect(parseInboxFilters('?q=%20Ana%20')).toEqual({query: 'Ana', scope: everyScope})
})

test('no q is no query', () => {
  expect(parseInboxFilters('')).toEqual({query: '', scope: everyScope})
})

test('a q of only spaces is no query', () => {
  expect(parseInboxFilters('?q=%20%20')).toEqual({query: '', scope: everyScope})
})

test('reads the scope beside the search', () => {
  expect(parseInboxFilters('?q=ana&about=team&teamId=t1')).toEqual({
    query: 'ana',
    scope: {kind: 'team', id: 't1'}
  })
})
