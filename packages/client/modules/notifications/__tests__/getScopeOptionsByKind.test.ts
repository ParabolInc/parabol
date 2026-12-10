import type {NotificationScope} from '../getNotificationScope'
import getScopeOptionsByKind from '../getScopeOptionsByKind'
import makeInboxSupportThread from '../support/__tests__/makeInboxSupportThread'
import makeInboxNotification from './makeInboxNotification'

const cTeam = {id: 't1', name: 'C Team'}
const platform = {id: 't2', name: 'Platform'}
const zeta = {id: 'o2', name: 'Zeta'}
const acme = {id: 'o1', name: 'Acme'}
const roadmap = {id: 'page:2', name: 'Roadmap'}
const untitledPage = {id: 'page:1', name: '<Untitled>'}

const rowsAbout = (scopes: (NotificationScope | null)[]) =>
  scopes.map((scope, index) => makeInboxNotification(`n${index}`, 'UNREAD', {scope}))

const notifications = rowsAbout([
  {kind: 'team', option: platform},
  {kind: 'page', option: roadmap},
  {kind: 'organization', option: zeta},
  {kind: 'team', option: cTeam},
  {kind: 'organization', option: acme},
  {kind: 'team', option: platform},
  {kind: 'page', option: untitledPage},
  {kind: 'page', option: roadmap},
  {kind: 'organization', option: zeta}
])

test('lists each team, organization and Page once, by name', () => {
  expect(getScopeOptionsByKind(notifications, new Set(['t1', 't2']))).toEqual({
    organization: [acme, zeta],
    team: [cTeam, platform],
    page: [untitledPage, roadmap]
  })
})

test('offers only teams the viewer is on', () => {
  expect(getScopeOptionsByKind(notifications, new Set(['t1'])).team).toEqual([cTeam])
  expect(getScopeOptionsByKind(notifications, new Set()).team).toEqual([])
})

test('a support conversation offers its organization', () => {
  const rows = [
    ...rowsAbout([{kind: 'organization', option: zeta}]),
    makeInboxSupportThread('supportThread:acme')
  ]
  expect(getScopeOptionsByKind(rows, new Set()).organization).toEqual([acme, zeta])
})

test('join requests and prompts add no organization option', () => {
  const joinRows = rowsAbout([{kind: 'organization', option: null}, null])
  expect(getScopeOptionsByKind(joinRows, new Set())).toEqual({
    organization: [],
    team: [],
    page: []
  })
})
