import getSelectionSearch from '../getSelectionSearch'

test.each([
  {
    kind: 'notification' as const,
    expectedSearch: {
      notification: 'selected1',
      meeting: undefined,
      whatsNew: undefined,
      supportThread: undefined
    }
  },
  {
    kind: 'meeting' as const,
    expectedSearch: {
      notification: undefined,
      meeting: 'selected1',
      whatsNew: undefined,
      supportThread: undefined
    }
  },
  {
    kind: 'whatsNew' as const,
    expectedSearch: {
      notification: undefined,
      meeting: undefined,
      whatsNew: 'selected1',
      supportThread: undefined
    }
  }
])('sets the selected kind and clears the other three: $kind', ({kind, expectedSearch}) => {
  const selectionSearch = getSelectionSearch({kind, id: 'selected1'})
  expect(selectionSearch).toStrictEqual(expectedSearch)
  expect(Object.keys(selectionSearch).sort()).toEqual([
    'meeting',
    'notification',
    'supportThread',
    'whatsNew'
  ])
})

test('a supportThread selection sets supportThread and clears the other three', () => {
  const selectionSearch = getSelectionSearch({kind: 'supportThread', id: 'supportThread1'})
  expect(selectionSearch).toStrictEqual({
    notification: undefined,
    meeting: undefined,
    whatsNew: undefined,
    supportThread: 'supportThread1'
  })
  expect(Object.keys(selectionSearch).sort()).toEqual([
    'meeting',
    'notification',
    'supportThread',
    'whatsNew'
  ])
})

test('null clears all four', () => {
  const selectionSearch = getSelectionSearch(null)
  expect(selectionSearch).toStrictEqual({
    notification: undefined,
    meeting: undefined,
    whatsNew: undefined,
    supportThread: undefined
  })
  expect(Object.keys(selectionSearch).sort()).toEqual([
    'meeting',
    'notification',
    'supportThread',
    'whatsNew'
  ])
})
