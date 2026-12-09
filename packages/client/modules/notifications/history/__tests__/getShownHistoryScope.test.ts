import getShownHistoryScope from '../getShownHistoryScope'

test.each([
  {case: 'everything', urlScope: {kind: 'all'} as const},
  {case: 'a kind with no id', urlScope: {kind: 'team', id: null} as const}
])('$case, shown over the unscoped rows, is loaded', ({urlScope}) => {
  expect(getShownHistoryScope(urlScope, null)).toEqual({scope: urlScope, isScopeLoaded: true})
})

test.each([
  {urlScope: {kind: 'organization', id: 'o1'} as const, loadedScope: {orgIds: ['o1']}},
  {urlScope: {kind: 'team', id: 't1'} as const, loadedScope: {teamIds: ['t1']}},
  {urlScope: {kind: 'page', id: 'p1'} as const, loadedScope: {pageIds: ['p1']}}
])('a $urlScope.kind id shown over its own rows is loaded', ({urlScope, loadedScope}) => {
  const shownHistoryScope = getShownHistoryScope(urlScope, loadedScope)
  expect(shownHistoryScope).toEqual({scope: urlScope, isScopeLoaded: true})
  expect(shownHistoryScope.scope).toBe(urlScope)
})

test('an id picked over unscoped rows shows its kind with no id until its rows land', () => {
  expect(getShownHistoryScope({kind: 'team', id: 't1'}, null)).toEqual({
    scope: {kind: 'team', id: null},
    isScopeLoaded: false
  })
})

test('a second team picked over the first team’s rows keeps the first team until its rows land', () => {
  expect(getShownHistoryScope({kind: 'team', id: 't2'}, {teamIds: ['t1']})).toEqual({
    scope: {kind: 'team', id: 't1'},
    isScopeLoaded: false
  })
})

test.each([
  {case: 'clearing to everything', urlScope: {kind: 'all'} as const},
  {case: 'clearing to the kind', urlScope: {kind: 'page', id: null} as const},
  {case: 'moving to another kind', urlScope: {kind: 'team', id: 'p1'} as const}
])('$case keeps the picked Page until the new rows land', ({urlScope}) => {
  expect(getShownHistoryScope(urlScope, {pageIds: ['p1']})).toEqual({
    scope: {kind: 'page', id: 'p1'},
    isScopeLoaded: false
  })
})

test('Support shown over its own rows is loaded', () => {
  const urlScope = {kind: 'support'} as const
  const shownHistoryScope = getShownHistoryScope(urlScope, {supportThreads: true})
  expect(shownHistoryScope).toEqual({scope: urlScope, isScopeLoaded: true})
  expect(shownHistoryScope.scope).toBe(urlScope)
})

test('Support picked over other rows shows Support, not loaded, until its rows land', () => {
  expect(getShownHistoryScope({kind: 'support'}, null)).toEqual({
    scope: {kind: 'support'},
    isScopeLoaded: false
  })
  expect(getShownHistoryScope({kind: 'support'}, {teamIds: ['t1']})).toEqual({
    scope: {kind: 'team', id: 't1'},
    isScopeLoaded: false
  })
})

test.each([
  {case: 'clearing to everything', urlScope: {kind: 'all'} as const},
  {case: 'moving to a kind', urlScope: {kind: 'team', id: null} as const},
  {case: 'picking an id', urlScope: {kind: 'organization', id: 'o1'} as const}
])('$case keeps Support until the new rows land', ({urlScope}) => {
  expect(getShownHistoryScope(urlScope, {supportThreads: true})).toEqual({
    scope: {kind: 'support'},
    isScopeLoaded: false
  })
})
