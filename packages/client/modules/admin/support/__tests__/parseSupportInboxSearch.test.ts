import parseSupportInboxSearch from '../parseSupportInboxSearch'

test.each([
  ['', {filter: 'open', search: null}],
  ['?filter=resolved', {filter: 'resolved', search: null}],
  ['?filter=everything&q=%20acme%20', {filter: 'open', search: 'acme'}],
  ['?filter=waitingOnUs&q=', {filter: 'waitingOnUs', search: null}]
])('%j reads as %j', (searchStr, expected) => {
  expect(parseSupportInboxSearch(searchStr)).toEqual(expected)
})
