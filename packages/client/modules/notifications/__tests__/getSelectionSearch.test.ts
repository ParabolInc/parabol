import getSelectionSearch from '../getSelectionSearch'

test.each([
  {
    kind: 'notification' as const,
    expectedSearch: {notification: 'selected1', meeting: undefined, whatsNew: undefined}
  },
  {
    kind: 'meeting' as const,
    expectedSearch: {notification: undefined, meeting: 'selected1', whatsNew: undefined}
  },
  {
    kind: 'whatsNew' as const,
    expectedSearch: {notification: undefined, meeting: undefined, whatsNew: 'selected1'}
  }
])('sets the selected kind and clears the other two: $kind', ({kind, expectedSearch}) => {
  const selectionSearch = getSelectionSearch({kind, id: 'selected1'})
  expect(selectionSearch).toStrictEqual(expectedSearch)
  expect(Object.keys(selectionSearch).sort()).toEqual(['meeting', 'notification', 'whatsNew'])
})

test('null clears all three', () => {
  const selectionSearch = getSelectionSearch(null)
  expect(selectionSearch).toStrictEqual({
    notification: undefined,
    meeting: undefined,
    whatsNew: undefined
  })
  expect(Object.keys(selectionSearch).sort()).toEqual(['meeting', 'notification', 'whatsNew'])
})
