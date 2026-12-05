import {getVisibleBreadcrumbAncestors} from '../getVisibleBreadcrumbAncestors'

test('shows up to two ancestors', () => {
  expect(getVisibleBreadcrumbAncestors(['a'])).toEqual({
    visibleAncestors: ['a'],
    hiddenAncestors: []
  })
  expect(getVisibleBreadcrumbAncestors(['a', 'b'])).toEqual({
    visibleAncestors: ['a', 'b'],
    hiddenAncestors: []
  })
})

test('keeps the oldest and the parent and hides the rest', () => {
  expect(getVisibleBreadcrumbAncestors(['a', 'b', 'c', 'd'])).toEqual({
    visibleAncestors: ['a', 'd'],
    hiddenAncestors: ['b', 'c']
  })
  expect(getVisibleBreadcrumbAncestors(['a', 'b', 'c'])).toEqual({
    visibleAncestors: ['a', 'c'],
    hiddenAncestors: ['b']
  })
})

test('no ancestors', () => {
  expect(getVisibleBreadcrumbAncestors([])).toEqual({visibleAncestors: [], hiddenAncestors: []})
})
