import getRowIdsKeepingSelection from '../getRowIdsKeepingSelection'

test('puts a selected id that left the list back at its remembered index', () => {
  expect(getRowIdsKeepingSelection(['a', 'c'], 'b', 1)).toEqual(['a', 'b', 'c'])
})

test('puts it last when the list got shorter than its index', () => {
  expect(getRowIdsKeepingSelection(['a'], 'c', 2)).toEqual(['a', 'c'])
})

test('returns the list itself when the selected id is listed', () => {
  const listedRowIds = ['a', 'b', 'c']
  expect(getRowIdsKeepingSelection(listedRowIds, 'b', 1)).toBe(listedRowIds)
})

test('returns the list itself with no remembered index', () => {
  const listedRowIds = ['a', 'c']
  expect(getRowIdsKeepingSelection(listedRowIds, 'b', null)).toBe(listedRowIds)
})

test('returns the list itself with nothing selected', () => {
  const listedRowIds = ['a', 'c']
  expect(getRowIdsKeepingSelection(listedRowIds, null, 1)).toBe(listedRowIds)
})
