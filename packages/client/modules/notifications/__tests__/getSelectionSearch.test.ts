import getSelectionSearch from '../getSelectionSearch'

test.each([
  {
    kind: 'notification' as const,
    expectedSearch: {
      notification: 'selected1',
      meeting: undefined,
      whatsNew: undefined,
      thread: undefined
    }
  },
  {
    kind: 'meeting' as const,
    expectedSearch: {
      notification: undefined,
      meeting: 'selected1',
      whatsNew: undefined,
      thread: undefined
    }
  },
  {
    kind: 'whatsNew' as const,
    expectedSearch: {
      notification: undefined,
      meeting: undefined,
      whatsNew: 'selected1',
      thread: undefined
    }
  }
])('sets the selected kind and clears the other three: $kind', ({kind, expectedSearch}) => {
  const selectionSearch = getSelectionSearch({kind, id: 'selected1'})
  expect(selectionSearch).toStrictEqual(expectedSearch)
  expect(Object.keys(selectionSearch).sort()).toEqual([
    'meeting',
    'notification',
    'thread',
    'whatsNew'
  ])
})

test('a thread selection sets thread and clears the other three', () => {
  const selectionSearch = getSelectionSearch({kind: 'thread', id: 'thread1'})
  expect(selectionSearch).toStrictEqual({
    notification: undefined,
    meeting: undefined,
    whatsNew: undefined,
    thread: 'thread1'
  })
  expect(Object.keys(selectionSearch).sort()).toEqual([
    'meeting',
    'notification',
    'thread',
    'whatsNew'
  ])
})

test('null clears all four', () => {
  const selectionSearch = getSelectionSearch(null)
  expect(selectionSearch).toStrictEqual({
    notification: undefined,
    meeting: undefined,
    whatsNew: undefined,
    thread: undefined
  })
  expect(Object.keys(selectionSearch).sort()).toEqual([
    'meeting',
    'notification',
    'thread',
    'whatsNew'
  ])
})
