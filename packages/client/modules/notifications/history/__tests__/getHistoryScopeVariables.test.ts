import {parseSearch, stringifySearch} from '../../../../routing/searchParams'
import parseScopeFilter from '../../scope/parseScopeFilter'
import getShownHistoryScope from '../getShownHistoryScope'
import {getHistoryScopeVariables} from '../historyQueryVariables'

const NO_SHOW_VARIABLES = {meetingTypes: null, includeNotifications: null}
const ALL_MEETING_TYPES = ['retrospective', 'action', 'poker', 'teamPrompt', 'teamHealth']

const setSupportChat = (isChatEnabled: boolean) => {
  Object.assign(globalThis, {window: {__ACTION__: {SUPPORT_CHAT_ENABLED: isChatEnabled}}})
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'window')
})

test('a picked id is the one scope History is loaded with', () => {
  expect(getHistoryScopeVariables({about: 'team', teamId: 't1'})).toEqual({
    scope: {teamIds: ['t1']},
    ...NO_SHOW_VARIABLES
  })
  expect(getHistoryScopeVariables({about: 'organization', orgId: 'o1'})).toEqual({
    scope: {orgIds: ['o1']},
    ...NO_SHOW_VARIABLES
  })
  expect(getHistoryScopeVariables({about: 'page', pageId: 'p1'})).toEqual({
    scope: {pageIds: ['p1']},
    ...NO_SHOW_VARIABLES
  })
})

test('only the id that matches the kind counts', () => {
  expect(
    getHistoryScopeVariables({about: 'team', teamId: 't1', orgId: 'o1', pageId: 'p1'})
  ).toEqual({scope: {teamIds: ['t1']}, ...NO_SHOW_VARIABLES})
  expect(getHistoryScopeVariables({about: 'page', teamId: 't1'})).toEqual({
    scope: null,
    ...NO_SHOW_VARIABLES
  })
})

test('no kind, a kind with no id, an empty id or an unknown kind loads everything', () => {
  expect(getHistoryScopeVariables({})).toEqual({scope: null, ...NO_SHOW_VARIABLES})
  expect(getHistoryScopeVariables({teamId: 't1'})).toEqual({scope: null, ...NO_SHOW_VARIABLES})
  expect(getHistoryScopeVariables({about: 'team'})).toEqual({scope: null, ...NO_SHOW_VARIABLES})
  expect(getHistoryScopeVariables({about: 'team', teamId: ''})).toEqual({
    scope: null,
    ...NO_SHOW_VARIABLES
  })
  expect(getHistoryScopeVariables({about: 'meeting', meetingId: 'm1'})).toEqual({
    scope: null,
    ...NO_SHOW_VARIABLES
  })
  expect(getHistoryScopeVariables({about: 'toString'})).toEqual({scope: null, ...NO_SHOW_VARIABLES})
  expect(getHistoryScopeVariables({about: 'team', teamId: 7})).toEqual({
    scope: null,
    ...NO_SHOW_VARIABLES
  })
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
  expect(getHistoryScopeVariables(search)).toEqual({scope, ...NO_SHOW_VARIABLES})
  expect(getShownHistoryScope(urlScope, scope).isScopeLoaded).toBe(true)
})

test('with support chat on, Support loads only support conversations', () => {
  setSupportChat(true)
  expect(getHistoryScopeVariables({about: 'support'})).toEqual({
    scope: {supportThreads: true},
    ...NO_SHOW_VARIABLES
  })
  expect(getHistoryScopeVariables({about: 'support', orgId: 'o1'})).toEqual({
    scope: {supportThreads: true},
    ...NO_SHOW_VARIABLES
  })
})

test('with support chat off, Support loads everything', () => {
  setSupportChat(false)
  expect(getHistoryScopeVariables({about: 'support'})).toEqual({scope: null, ...NO_SHOW_VARIABLES})
})

test('a team’s show names its meeting kinds and whether notifications stay', () => {
  const team = {about: 'team', teamId: 't1'}
  expect(getHistoryScopeVariables({...team, show: 'retrospective,poker'})).toEqual({
    scope: {teamIds: ['t1']},
    meetingTypes: ['retrospective', 'poker'],
    includeNotifications: false
  })
  expect(getHistoryScopeVariables({...team, show: 'poker,notifications'})).toEqual({
    scope: {teamIds: ['t1']},
    meetingTypes: ['poker'],
    includeNotifications: true
  })
  expect(getHistoryScopeVariables({...team, show: 'notifications'})).toEqual({
    scope: {teamIds: ['t1']},
    meetingTypes: [],
    includeNotifications: true
  })
})

test('an organization’s Meetings asks for all five kinds', () => {
  const organization = {about: 'organization', orgId: 'o1'}
  expect(getHistoryScopeVariables({...organization, show: 'meetings'})).toEqual({
    scope: {orgIds: ['o1']},
    meetingTypes: ALL_MEETING_TYPES,
    includeNotifications: false
  })
  expect(getHistoryScopeVariables({...organization, show: 'notifications,meetings'})).toEqual({
    scope: {orgIds: ['o1']},
    meetingTypes: ALL_MEETING_TYPES,
    includeNotifications: true
  })
})

test('the default show, or show on All, Support or a Page, sends neither argument', () => {
  const team = {about: 'team', teamId: 't1'}
  const organization = {about: 'organization', orgId: 'o1'}
  const everyTeamKind = 'retrospective,action,poker,teamPrompt,teamHealth,notifications'
  expect(getHistoryScopeVariables(team)).toEqual({scope: {teamIds: ['t1']}, ...NO_SHOW_VARIABLES})
  expect(getHistoryScopeVariables({...team, show: everyTeamKind})).toEqual({
    scope: {teamIds: ['t1']},
    ...NO_SHOW_VARIABLES
  })
  expect(
    getHistoryScopeVariables({
      ...team,
      show: 'notifications,teamHealth,action,poker,teamPrompt,retrospective'
    })
  ).toEqual({
    scope: {teamIds: ['t1']},
    ...NO_SHOW_VARIABLES
  })
  expect(getHistoryScopeVariables({...organization, show: 'notifications'})).toEqual({
    scope: {orgIds: ['o1']},
    ...NO_SHOW_VARIABLES
  })
  expect(getHistoryScopeVariables({show: 'poker'})).toEqual({scope: null, ...NO_SHOW_VARIABLES})
  expect(getHistoryScopeVariables({about: 'team', show: 'poker'})).toEqual({
    scope: null,
    ...NO_SHOW_VARIABLES
  })
  expect(getHistoryScopeVariables({about: 'page', pageId: 'p1', show: 'poker'})).toEqual({
    scope: {pageIds: ['p1']},
    ...NO_SHOW_VARIABLES
  })
  setSupportChat(true)
  expect(getHistoryScopeVariables({about: 'support', show: 'poker'})).toEqual({
    scope: {supportThreads: true},
    ...NO_SHOW_VARIABLES
  })
})

test('a stale or hand-typed show falls back to the scope’s default', () => {
  const team = {about: 'team', teamId: 't1'}
  const organization = {about: 'organization', orgId: 'o1'}
  const defaultTeamVariables = {scope: {teamIds: ['t1']}, ...NO_SHOW_VARIABLES}
  const defaultOrganizationVariables = {scope: {orgIds: ['o1']}, ...NO_SHOW_VARIABLES}
  expect(getHistoryScopeVariables({...organization, show: 'poker'})).toEqual(
    defaultOrganizationVariables
  )
  expect(getHistoryScopeVariables({...team, show: 'meetings'})).toEqual(defaultTeamVariables)
  expect(getHistoryScopeVariables({...team, show: 'bogus'})).toEqual(defaultTeamVariables)
  expect(getHistoryScopeVariables({...team, show: ''})).toEqual(defaultTeamVariables)
  expect(getHistoryScopeVariables({...team, show: ['poker', 'action']})).toEqual(
    defaultTeamVariables
  )
  expect(getHistoryScopeVariables({...team, show: 'notifications,notifications'})).toEqual({
    scope: {teamIds: ['t1']},
    meetingTypes: [],
    includeNotifications: true
  })
})
