import filterInboxNotifications from '../filterInboxNotifications'
import type {NotificationScope} from '../getNotificationScope'
import type {ScopeFilterValue} from '../scope/ScopeFilterValue'
import type {InboxNotification} from '../useInboxNotifications'
import makeInboxWhatsNewEntry from '../whatsNew/__tests__/makeInboxWhatsNewEntry'
import makeInboxNotification from './makeInboxNotification'

const cTeamScope: NotificationScope = {kind: 'team', option: {id: 't1', name: 'C Team'}}
const platformScope: NotificationScope = {kind: 'team', option: {id: 't2', name: 'Platform'}}
const roadmapScope: NotificationScope = {kind: 'page', option: {id: 'page:1', name: 'Roadmap'}}
const acmeScope: NotificationScope = {kind: 'organization', option: {id: 'o1', name: 'Acme'}}
const joinScope: NotificationScope = {kind: 'organization', option: null}
const everyScope: ScopeFilterValue = {kind: 'all'}

const notifications = [
  makeInboxNotification('a', 'UNREAD', {searchText: 'Ana Lopez\nC Team', scope: cTeamScope}),
  makeInboxNotification('b', 'UNREAD', {searchText: 'Sam Kim\nC Team', scope: cTeamScope}),
  makeInboxNotification('c', 'UNREAD', {
    searchText: 'Riley Chen\nRoadmap\nana@acme.co',
    scope: roadmapScope
  }),
  makeInboxNotification('d', 'UNREAD', {searchText: 'Platform', scope: platformScope}),
  makeInboxNotification('e', 'UNREAD', {searchText: 'Acme', scope: acmeScope}),
  makeInboxNotification('f', 'UNREAD', {searchText: 'kai@acme.co', scope: joinScope}),
  makeInboxNotification('g', 'UNREAD', {searchText: 'Unscoped', scope: null})
]

const idsOf = (shownNotifications: readonly InboxNotification[]) =>
  shownNotifications.map(({id}) => id)

const filterBy = (query: string, scope: ScopeFilterValue) =>
  idsOf(filterInboxNotifications(notifications, {query, scope}))

test('matches any name in any letter case and keeps list order', () => {
  expect(filterBy('ana', everyScope)).toEqual(['a', 'c'])
  expect(filterBy('ROADMAP', everyScope)).toEqual(['c'])
  expect(filterBy('c team', everyScope)).toEqual(['a', 'b'])
})

test('a blank query under All keeps every notification', () => {
  expect(filterInboxNotifications(notifications, {query: '', scope: everyScope})).toBe(
    notifications
  )
})

test('a query can’t span two names', () => {
  expect(filterBy('lopez c team', everyScope)).toEqual([])
})

test('a query that names nothing shown matches nothing', () => {
  expect(filterBy('zebra', everyScope)).toEqual([])
})

test('a kind with nothing picked keeps every row of that kind, join rows included', () => {
  expect(filterBy('', {kind: 'organization', id: null})).toEqual(['e', 'f'])
  expect(filterBy('', {kind: 'team', id: null})).toEqual(['a', 'b', 'd'])
  expect(filterBy('', {kind: 'page', id: null})).toEqual(['c'])
})

test('a picked option keeps only its rows', () => {
  expect(filterBy('', {kind: 'team', id: 't1'})).toEqual(['a', 'b'])
  expect(filterBy('', {kind: 'organization', id: 'o1'})).toEqual(['e'])
  expect(filterBy('', {kind: 'page', id: 't1'})).toEqual([])
})

test('a Page filter keeps that Page’s mentions and drops another Page’s', () => {
  const q4PlanScope: NotificationScope = {kind: 'page', option: {id: 'page:2', name: 'Q4 plan'}}
  const pageMentions = [
    makeInboxNotification('m1', 'UNREAD', {searchText: 'Ana Lopez\nRoadmap', scope: roadmapScope}),
    makeInboxNotification('m2', 'UNREAD', {searchText: 'Ana Lopez\nQ4 plan', scope: q4PlanScope}),
    makeInboxNotification('m3', 'UNREAD', {searchText: 'Sam Kim\nRoadmap', scope: roadmapScope})
  ]
  const idsUnder = (scope: ScopeFilterValue) =>
    idsOf(filterInboxNotifications(pageMentions, {query: '', scope}))
  expect(idsUnder({kind: 'page', id: 'page:1'})).toEqual(['m1', 'm3'])
  expect(idsUnder({kind: 'page', id: 'page:2'})).toEqual(['m2'])
  expect(idsOf(filterInboxNotifications(pageMentions, {query: 'ana', scope: everyScope}))).toEqual([
    'm1',
    'm2'
  ])
})

test('rows with no scope show only under All', () => {
  expect(filterBy('unscoped', everyScope)).toEqual(['g'])
  expect(filterBy('unscoped', {kind: 'organization', id: null})).toEqual([])
  expect(filterBy('unscoped', {kind: 'team', id: null})).toEqual([])
  expect(filterBy('unscoped', {kind: 'page', id: null})).toEqual([])
})

test('scope and search together', () => {
  expect(filterBy('ana', {kind: 'team', id: null})).toEqual(['a'])
  expect(filterBy('acme', {kind: 'organization', id: null})).toEqual(['e', 'f'])
  expect(filterBy('acme', {kind: 'organization', id: 'o1'})).toEqual(['e'])
  expect(filterBy('sam', {kind: 'team', id: 't2'})).toEqual([])
})

test('a scope with no query reads no row’s search text', () => {
  const readSearchText = jest.fn(() => 'Ana Lopez')
  const cTeamNotification = makeInboxNotification('a', 'UNREAD', {scope: cTeamScope})
  Object.defineProperty(cTeamNotification, 'searchText', {get: readSearchText})
  const shownNotifications = filterInboxNotifications([cTeamNotification], {
    query: '',
    scope: {kind: 'team', id: 't1'}
  })
  expect(idsOf(shownNotifications)).toEqual(['a'])
  expect(readSearchText).not.toHaveBeenCalled()
})

const embedBlocksEntry = makeInboxWhatsNewEntry('WhatsNew:embedBlocks', 'UNREAD', {
  searchText: 'Embed blocks in Pages\nPaste a link to see it inline.\nFigma and Loom work today.'
})

test('a scope filter hides What’s new entries', () => {
  expect(filterInboxNotifications([embedBlocksEntry], {query: '', scope: everyScope})).toEqual([
    embedBlocksEntry
  ])
  for (const kind of ['organization', 'team', 'page'] as const) {
    expect(
      filterInboxNotifications([embedBlocksEntry], {query: '', scope: {kind, id: null}})
    ).toEqual([])
  }
})

test('a search finds an entry by a word in its second paragraph', () => {
  expect(filterInboxNotifications([embedBlocksEntry], {query: 'figma', scope: everyScope})).toEqual(
    [embedBlocksEntry]
  )
  expect(filterInboxNotifications([embedBlocksEntry], {query: 'zebra', scope: everyScope})).toEqual(
    []
  )
})
