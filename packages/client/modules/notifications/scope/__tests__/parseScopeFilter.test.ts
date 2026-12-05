import parseScopeFilter from '../parseScopeFilter'

test('reads the kind and its own id', () => {
  expect(parseScopeFilter('?about=team&teamId=t1')).toEqual({kind: 'team', id: 't1'})
  expect(parseScopeFilter('?about=organization&orgId=o1')).toEqual({
    kind: 'organization',
    id: 'o1'
  })
  expect(parseScopeFilter('?about=page&pageId=page%3A9')).toEqual({kind: 'page', id: 'page:9'})
})

test('a kind with no id is every one of that kind', () => {
  expect(parseScopeFilter('?about=team')).toEqual({kind: 'team', id: null})
  expect(parseScopeFilter('?about=team&teamId=')).toEqual({kind: 'team', id: null})
})

test('only the kind’s own id counts', () => {
  expect(parseScopeFilter('?about=page&teamId=t1')).toEqual({kind: 'page', id: null})
})

test('an unknown kind, or none, is All', () => {
  expect(parseScopeFilter('?about=planet')).toEqual({kind: 'all'})
  expect(parseScopeFilter('?about=constructor')).toEqual({kind: 'all'})
  expect(parseScopeFilter('?teamId=t1')).toEqual({kind: 'all'})
  expect(parseScopeFilter('')).toEqual({kind: 'all'})
})
