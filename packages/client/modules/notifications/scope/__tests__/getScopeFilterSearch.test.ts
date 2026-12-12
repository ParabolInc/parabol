import getScopeFilterSearch from '../getScopeFilterSearch'

test('writes the kind and its own id, and every other scope key and show as undefined', () => {
  expect(getScopeFilterSearch({kind: 'team', id: 't1'})).toStrictEqual({
    about: 'team',
    orgId: undefined,
    teamId: 't1',
    pageId: undefined,
    show: undefined
  })
  expect(getScopeFilterSearch({kind: 'organization', id: 'o1'})).toStrictEqual({
    about: 'organization',
    orgId: 'o1',
    teamId: undefined,
    pageId: undefined,
    show: undefined
  })
})

test('a kind with nothing picked writes no id', () => {
  expect(getScopeFilterSearch({kind: 'page', id: null})).toStrictEqual({
    about: 'page',
    orgId: undefined,
    teamId: undefined,
    pageId: undefined,
    show: undefined
  })
})

test('All writes every scope key and show as undefined', () => {
  expect(getScopeFilterSearch({kind: 'all'})).toStrictEqual({
    about: undefined,
    orgId: undefined,
    teamId: undefined,
    pageId: undefined,
    show: undefined
  })
})
