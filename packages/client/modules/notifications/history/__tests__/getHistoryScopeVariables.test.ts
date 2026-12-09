import {parseSearch, stringifySearch} from '../../../../routing/searchParams'
import parseScopeFilter from '../../scope/parseScopeFilter'
import getShownHistoryScope from '../getShownHistoryScope'
import {getHistoryScopeVariables} from '../historyQueryVariables'

const setSupportChat = (isChatEnabled: boolean) => {
  Object.assign(globalThis, {window: {__ACTION__: {SUPPORT_CHAT_ENABLED: isChatEnabled}}})
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'window')
})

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

test.each([
  ['?about=team&teamId=a&teamId=b', {kind: 'team', id: '["a","b"]'}, {teamIds: ['["a","b"]']}],
  [
    '?about=organization&orgId=o1&orgId=o2',
    {kind: 'organization', id: '["o1","o2"]'},
    {orgIds: ['["o1","o2"]']}
  ],
  ['?about=team&teamId=&teamId=b', {kind: 'team', id: '["","b"]'}, {teamIds: ['["","b"]']}],
  ['?about=team&about=page&teamId=a&pageId=p1', {kind: 'all'}, null]
])('a repeated param in %s loads what the URL names', (searchStr, expectedUrlScope, scope) => {
  const search = parseSearch(searchStr)
  const urlScope = parseScopeFilter(stringifySearch(search))
  expect(urlScope).toEqual(expectedUrlScope)
  expect(getHistoryScopeVariables(search)).toEqual({scope})
  expect(getShownHistoryScope(urlScope, scope).isScopeLoaded).toBe(true)
})

test('with support chat on, Support loads only support conversations', () => {
  setSupportChat(true)
  expect(getHistoryScopeVariables({about: 'support'})).toEqual({scope: {supportThreads: true}})
  expect(getHistoryScopeVariables({about: 'support', orgId: 'o1'})).toEqual({
    scope: {supportThreads: true}
  })
})

test('with support chat off, Support loads everything', () => {
  setSupportChat(false)
  expect(getHistoryScopeVariables({about: 'support'})).toEqual({scope: null})
})
