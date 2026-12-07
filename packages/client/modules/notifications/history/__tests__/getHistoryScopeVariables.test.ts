import {getHistoryScopeVariables} from '../historyQueryVariables'

test('a picked id is the one scope History is loaded with', () => {
  expect(getHistoryScopeVariables({about: 'team', teamId: 't1'})).toEqual({
    scope: {teamIds: ['t1']}
  })
  expect(getHistoryScopeVariables({about: 'organization', orgId: 'o1'})).toEqual({
    scope: {orgIds: ['o1']}
  })
  expect(getHistoryScopeVariables({about: 'page', pageId: 'p1'})).toEqual({
    scope: {pageIds: ['p1']}
  })
})

test('only the id that matches the kind counts', () => {
  expect(
    getHistoryScopeVariables({about: 'team', teamId: 't1', orgId: 'o1', pageId: 'p1'})
  ).toEqual({scope: {teamIds: ['t1']}})
  expect(getHistoryScopeVariables({about: 'page', teamId: 't1'})).toEqual({scope: null})
})

test('no kind, a kind with no id, an empty id or an unknown kind loads everything', () => {
  expect(getHistoryScopeVariables({})).toEqual({scope: null})
  expect(getHistoryScopeVariables({teamId: 't1'})).toEqual({scope: null})
  expect(getHistoryScopeVariables({about: 'team'})).toEqual({scope: null})
  expect(getHistoryScopeVariables({about: 'team', teamId: ''})).toEqual({scope: null})
  expect(getHistoryScopeVariables({about: 'meeting', meetingId: 'm1'})).toEqual({scope: null})
  expect(getHistoryScopeVariables({about: 'toString'})).toEqual({scope: null})
  expect(getHistoryScopeVariables({about: 'team', teamId: 7})).toEqual({scope: null})
})
