import getMaxThreadSortOrder from '../getMaxThreadSortOrder'

const threadables = [
  {id: 'comment1', threadSortOrder: 1, replies: []},
  {
    id: 'comment2',
    threadSortOrder: 4,
    replies: [{threadSortOrder: 2}, {threadSortOrder: 7}, {threadSortOrder: null}]
  },
  {id: 'task1', threadSortOrder: 9, replies: null},
  {id: 'comment3', threadSortOrder: null}
]

test('a top-level comment goes after the last item', () => {
  expect(getMaxThreadSortOrder(threadables, null)).toBe(9)
})

test('a reply goes after the last reply under its top-level row', () => {
  expect(getMaxThreadSortOrder(threadables, {id: 'comment2', threadParentId: null})).toBe(7)
})

test('a reply to a reply goes under the same row', () => {
  expect(getMaxThreadSortOrder(threadables, {id: 'reply1', threadParentId: 'comment2'})).toBe(7)
})

test.each(['comment1', 'task1', 'comment3'])('a row with no replies starts at 0 (%s)', (rowId) => {
  expect(getMaxThreadSortOrder(threadables, {id: rowId, threadParentId: undefined})).toBe(0)
})

test.each([
  ['a top-level comment', {id: 'comment9', threadParentId: null}],
  ['a reply', {id: 'reply9', threadParentId: 'comment9'}]
])('a missing row starts at 0 (%s)', (_caseName, missingComment) => {
  expect(getMaxThreadSortOrder(threadables, missingComment)).toBe(0)
})

test('an empty thread starts at 0', () => {
  expect(getMaxThreadSortOrder([], null)).toBe(0)
})
