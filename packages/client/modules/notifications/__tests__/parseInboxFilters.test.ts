import parseInboxFilters from '../parseInboxFilters'

test('reads the trimmed q', () => {
  expect(parseInboxFilters('?q=%20Ana%20')).toEqual({query: 'Ana'})
})

test('no q is no query', () => {
  expect(parseInboxFilters('')).toEqual({query: ''})
})

test('a q of only spaces is no query', () => {
  expect(parseInboxFilters('?q=%20%20')).toEqual({query: ''})
})
