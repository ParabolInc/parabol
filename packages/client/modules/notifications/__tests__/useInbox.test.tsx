import '../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act, useReducer} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {
  NotificationStatusEnum,
  useInboxNotifications_viewer$key
} from '../../../__generated__/useInboxNotifications_viewer.graphql'
import type {useInboxSupportThreads_viewer$key} from '../../../__generated__/useInboxSupportThreads_viewer.graphql'
import type {useInboxWhatsNew_viewer$key} from '../../../__generated__/useInboxWhatsNew_viewer.graphql'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../utils/sleep'
import makeInboxSupportThread from '../support/__tests__/makeInboxSupportThread'
import type {InboxSupportThread} from '../support/useInboxSupportThreads'
import useInbox, {type InboxView} from '../useInbox'
import type {InboxNotification} from '../useInboxNotifications'
import makeInboxWhatsNewEntry from '../whatsNew/__tests__/makeInboxWhatsNewEntry'
import type {InboxWhatsNewEntry} from '../whatsNew/useInboxWhatsNew'
import makeInboxNotification from './makeInboxNotification'

const teamAndPageNotifications = [
  makeInboxNotification('n1', 'READ', {
    searchText: 'Maya Lopez',
    scope: {kind: 'team', option: {id: 't1', name: 'C Team'}}
  }),
  makeInboxNotification('n2', 'UNREAD', {
    searchText: 'Ana Ruiz',
    scope: {kind: 'team', option: {id: 't2', name: 'Platform'}}
  }),
  makeInboxNotification('n3', 'UNREAD', {
    searchText: 'Maya Chen',
    scope: {kind: 'page', option: {id: 'page:1', name: 'Roadmap'}}
  })
]
const acmeNotification = makeInboxNotification('n4', 'READ', {
  searchText: 'Acme',
  scope: {kind: 'organization', option: {id: 'o1', name: 'Acme'}}
})
const globexNotification = makeInboxNotification('n5', 'READ', {
  searchText: 'Globex',
  scope: {kind: 'organization', option: {id: 'o2', name: 'Globex'}}
})
const joinRequestNotification = makeInboxNotification('n6', 'UNREAD', {
  searchText: 'kai@acme.co',
  scope: {kind: 'organization', option: null}
})
const removalAt = (second: number) => new Date(Date.UTC(2026, 11, 4, 10, 0, second)).toISOString()
const makeRemoval = (
  id: string,
  second: number,
  teamName: string,
  status: NotificationStatusEnum = 'UNREAD'
) =>
  makeInboxNotification(id, status, {
    createdAt: removalAt(second),
    searchText: `Dana Lee\n${teamName}`,
    scope: {kind: 'team', option: {id: `team-${teamName}`, name: teamName}},
    burstCandidate: {
      evictorId: 'user2',
      organizationId: 'org2',
      organizationName: 'Globex',
      teamName
    }
  })
const designResearchOpsRemovals = [
  makeRemoval('k1', 30, 'Design'),
  makeRemoval('k2', 28, 'Research'),
  makeRemoval('k3', 26, 'Ops', 'READ')
]
let mockNotifications = teamAndPageNotifications
const mockViewerTeamIds = new Set(['t1'])

jest.mock('../useInboxNotifications', () => ({
  __esModule: true,
  default: () => ({
    notifications: mockNotifications,
    unreadNotificationCount: 2,
    viewerTeamIds: mockViewerTeamIds,
    leftTeamNotificationIds: new Set(),
    hasMoreThanCap: false,
    newestLoadedCreatedAt: null
  })
}))

let mockWhatsNewEntries: InboxWhatsNewEntry[] = []

jest.mock('../whatsNew/useInboxWhatsNew', () => ({
  __esModule: true,
  default: () => mockWhatsNewEntries
}))

let mockSupportThreads: InboxSupportThread[] = []

jest.mock('../support/useInboxSupportThreads', () => ({
  __esModule: true,
  default: () => mockSupportThreads
}))

const viewerRef = {} as useInboxNotifications_viewer$key &
  useInboxWhatsNew_viewer$key &
  useInboxSupportThreads_viewer$key
const inboxViews: InboxView[] = []
let rerenderProbe = () => {}
let probeSelectedId: string | null = null
const readAfter = '2026-11-03T00:00:00.000Z'

const InboxProbe = () => {
  const [, rerender] = useReducer((renderCount: number) => renderCount + 1, 0)
  rerenderProbe = rerender
  inboxViews.push(useInbox(viewerRef, probeSelectedId, readAfter))
  return null
}

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  inboxViews.length = 0
  mockNotifications = teamAndPageNotifications
  mockSupportThreads = []
  probeSelectedId = null
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

const readInbox = async (initialEntry: string) => {
  const router = createTestRouter({routes: {'/notifications': <InboxProbe />}, initialEntry})
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return inboxViews.at(-1)!
}

const showNotifications = async (notifications: InboxNotification[]) => {
  mockNotifications = notifications
  await act(async () => rerenderProbe())
  return inboxViews.at(-1)!
}

const getIds = (notifications: readonly InboxNotification[]) => notifications.map(({id}) => id)

test('sections and rows come from the matching rows, and unread is over every row', async () => {
  const inboxView = await readInbox('/notifications?q=lopez')
  expect(inboxView.filters).toEqual({query: 'lopez', scope: {kind: 'all'}})
  expect(inboxView.isFiltered).toBe(true)
  expect(inboxView.filteredByLabel).toBe('Filtered by “lopez”')
  expect(getIds(inboxView.sections.unread)).toEqual([])
  expect(getIds(inboxView.sections.read)).toEqual(['n1'])
  expect(getIds(inboxView.displayedNotifications)).toEqual(['n1'])
  expect(inboxView.hasUnread).toBe(true)
})

test('nothing in the URL is not filtered', async () => {
  const inboxView = await readInbox('/notifications')
  expect(inboxView.filters).toEqual({query: '', scope: {kind: 'all'}})
  expect(inboxView.isFiltered).toBe(false)
  expect(inboxView.filteredByLabel).toBe('')
  expect(getIds(inboxView.displayedNotifications)).toEqual(['n2', 'n3', 'n1'])
})

test('offers the loaded rows’ scopes, teams only while the viewer is on them', async () => {
  const inboxView = await readInbox('/notifications')
  expect(inboxView.scopeOptionsByKind).toEqual({
    organization: [],
    team: [{id: 't1', name: 'C Team'}],
    page: [{id: 'page:1', name: 'Roadmap'}]
  })
})

test('a picked scope counts as filtered', async () => {
  const inboxView = await readInbox('/notifications?about=team&teamId=t1')
  expect(inboxView.filters).toEqual({query: '', scope: {kind: 'team', id: 't1'}})
  expect(inboxView.isFiltered).toBe(true)
  expect(inboxView.filteredByLabel).toBe('Filtered by Team: C Team')
  expect(getIds(inboxView.displayedNotifications)).toEqual(['n1'])
})

test('a picked team the viewer isn’t on reads as all teams', async () => {
  const inboxView = await readInbox('/notifications?about=team&teamId=gone')
  expect(inboxView.filters).toEqual({query: '', scope: {kind: 'team', id: null}})
  expect(inboxView.isFiltered).toBe(true)
  expect(inboxView.filteredByLabel).toBe('Filtered by Team')
  expect(getIds(inboxView.displayedNotifications)).toEqual(['n2', 'n1'])
})

test('a render with the same search keeps the same filters, options and rows', async () => {
  const firstView = await readInbox('/notifications?q=maya&about=team&teamId=gone')
  expect(getIds(firstView.displayedNotifications)).toEqual(['n1'])
  await act(async () => rerenderProbe())
  const secondView = inboxViews.at(-1)!
  expect(secondView).not.toBe(firstView)
  expect(secondView.filters).toBe(firstView.filters)
  expect(secondView.scopeOptionsByKind).toBe(firstView.scopeOptionsByKind)
  expect(secondView.displayedNotifications).toBe(firstView.displayedNotifications)
})

test('a typed orgId with one organization reads as every organization', async () => {
  mockNotifications = [joinRequestNotification, acmeNotification]
  const inboxView = await readInbox('/notifications?about=organization&orgId=o1')
  expect(inboxView.scopeOptionsByKind.organization).toEqual([{id: 'o1', name: 'Acme'}])
  expect(inboxView.filters).toEqual({query: '', scope: {kind: 'organization', id: null}})
  expect(inboxView.isFiltered).toBe(true)
  expect(inboxView.filteredByLabel).toBe('Filtered by Organization')
  expect(getIds(inboxView.displayedNotifications)).toEqual(['n6', 'n4'])
})

test('a typed orgId with two organizations picks that organization', async () => {
  mockNotifications = [joinRequestNotification, acmeNotification, globexNotification]
  const inboxView = await readInbox('/notifications?about=organization&orgId=o1')
  expect(inboxView.filters).toEqual({query: '', scope: {kind: 'organization', id: 'o1'}})
  expect(inboxView.filteredByLabel).toBe('Filtered by Organization: Acme')
  expect(getIds(inboxView.displayedNotifications)).toEqual(['n4'])
})

test('a burst is one row in the list and in J/K order', async () => {
  mockNotifications = [...designResearchOpsRemovals, ...teamAndPageNotifications]
  const inboxView = await readInbox('/notifications')
  expect(getIds(inboxView.displayedNotifications)).toEqual(['k1', 'n2', 'n3', 'n1'])
  expect(inboxView.displayedNotifications[0]!.burst!.notificationIds).toEqual(['k1', 'k2', 'k3'])
})

test('a link to a burst member stands for its burst row', async () => {
  mockNotifications = [...designResearchOpsRemovals, ...teamAndPageNotifications]
  probeSelectedId = 'k2'
  const inboxView = await readInbox('/notifications?notification=k2')
  expect(inboxView.selectedRowId).toBe('k1')
  expect(inboxView.selectedBurst!.notificationIds).toEqual(['k1', 'k2', 'k3'])
})

test('a link to a plain row stands for itself, with no burst', async () => {
  mockNotifications = [...designResearchOpsRemovals, ...teamAndPageNotifications]
  probeSelectedId = 'n2'
  const inboxView = await readInbox('/notifications?notification=n2')
  expect(inboxView.selectedRowId).toBe('n2')
  expect(inboxView.selectedBurst).toBeNull()
})

test('searching a burst’s team finds the burst', async () => {
  mockNotifications = [...designResearchOpsRemovals, ...teamAndPageNotifications]
  const inboxView = await readInbox('/notifications?q=research')
  expect(getIds(inboxView.displayedNotifications)).toEqual(['k1'])
})

test('searching a burst’s organization finds the burst, but not a lone removal', async () => {
  mockNotifications = [...designResearchOpsRemovals, makeRemoval('k9', -3600, 'Sales')]
  const inboxView = await readInbox('/notifications?q=globex')
  expect(getIds(inboxView.displayedNotifications)).toEqual(['k1'])
})

test('a removal that joins the open burst keeps the burst in Unread', async () => {
  mockNotifications = [makeRemoval('k1', 30, 'Design'), makeRemoval('k2', 28, 'Research')]
  probeSelectedId = 'k1'
  await readInbox('/notifications?notification=k1')
  const readPair = [
    makeRemoval('k1', 30, 'Design', 'READ'),
    makeRemoval('k2', 28, 'Research', 'READ')
  ]
  expect(getIds((await showNotifications(readPair)).sections.unread)).toEqual(['k1'])
  const joinedView = await showNotifications([makeRemoval('k0', 40, 'Sales'), ...readPair])
  expect(joinedView.selectedRowId).toBe('k0')
  expect(getIds(joinedView.sections.unread)).toEqual(['k0'])
  const readView = await showNotifications([makeRemoval('k0', 40, 'Sales', 'READ'), ...readPair])
  expect(getIds(readView.sections.unread)).toEqual(['k0'])
  expect(getIds(readView.sections.read)).toEqual([])
})

test('a removal that pushes the oldest out of the open burst keeps it held as its own row', async () => {
  mockNotifications = [makeRemoval('k1', 30, 'Design'), makeRemoval('k2', -25, 'Research')]
  probeSelectedId = 'k1'
  const openedView = await readInbox('/notifications?notification=k1')
  expect(openedView.selectedBurst!.notificationIds).toEqual(['k1', 'k2'])
  const readPair = [
    makeRemoval('k1', 30, 'Design', 'READ'),
    makeRemoval('k2', -25, 'Research', 'READ')
  ]
  await showNotifications(readPair)
  const regroupedView = await showNotifications([makeRemoval('k0', 40, 'Sales'), ...readPair])
  expect(regroupedView.selectedRowId).toBe('k0')
  expect(regroupedView.selectedBurst!.notificationIds).toEqual(['k0', 'k1'])
  expect(getIds(regroupedView.sections.unread)).toEqual(['k0', 'k2'])
  expect(getIds(regroupedView.sections.read)).toEqual([])
  const splitOffRow = regroupedView.sections.unread[1]!
  expect({status: splitOffRow.status, burst: splitOffRow.burst}).toEqual({
    status: 'READ',
    burst: null
  })
  probeSelectedId = 'k2'
  const splitOffView = await showNotifications([makeRemoval('k0', 40, 'Sales'), ...readPair])
  expect(splitOffView.selectedRowId).toBe('k2')
  expect(splitOffView.selectedBurst).toBeNull()
})

describe('What’s new entries', () => {
  const unreadEntry = makeInboxWhatsNewEntry('WhatsNew:unreadEntry', 'UNREAD', {
    searchText: 'Embed blocks'
  })
  const secondUnreadEntry = makeInboxWhatsNewEntry('WhatsNew:secondUnreadEntry', 'UNREAD')
  const readEntry = makeInboxWhatsNewEntry('WhatsNew:readEntry', 'READ', {
    createdAt: '2026-12-01T10:00:00'
  })

  afterEach(() => {
    mockWhatsNewEntries = []
  })

  test('an unread entry counts as unread for the empty pane', async () => {
    mockNotifications = [acmeNotification, globexNotification]
    mockWhatsNewEntries = [unreadEntry]
    const inboxView = await readInbox('/notifications')
    expect(inboxView.hasUnread).toBe(true)
  })

  test('Mark all read’s notifications never include an entry', async () => {
    mockWhatsNewEntries = [unreadEntry, readEntry]
    const inboxView = await readInbox('/notifications')
    expect(getIds(inboxView.displayedNotifications)).toEqual(['n2', 'n3', 'n1'])
    expect(inboxView.rowIds).toEqual([
      'WhatsNew:unreadEntry',
      'n2',
      'n3',
      'n1',
      'WhatsNew:readEntry'
    ])
    expect(inboxView.rowKindById).toEqual(
      new Map([
        ['WhatsNew:unreadEntry', 'whatsNew'],
        ['n2', 'notification'],
        ['n3', 'notification'],
        ['n1', 'notification'],
        ['WhatsNew:readEntry', 'whatsNew']
      ])
    )
  })

  test('unreadWhatsNewEntryCount counts unread entries before filtering', async () => {
    mockWhatsNewEntries = [unreadEntry, secondUnreadEntry, readEntry]
    const inboxView = await readInbox('/notifications?q=zebra')
    expect(inboxView.sections.whatsNew).toEqual([])
    expect(inboxView.unreadWhatsNewEntryCount).toBe(2)
  })

  test('a selected entry is the selected row', async () => {
    mockWhatsNewEntries = [unreadEntry]
    probeSelectedId = 'WhatsNew:unreadEntry'
    const inboxView = await readInbox('/notifications?whatsNew=WhatsNew:unreadEntry')
    expect(inboxView.selectedRowId).toBe('WhatsNew:unreadEntry')
    expect(inboxView.selectedBurst).toBeNull()
  })

  test('a read entry delivered before the Inbox’s Read window is not a row', async () => {
    const beforeWindowEntry = makeInboxWhatsNewEntry('WhatsNew:beforeWindowEntry', 'READ', {
      createdAt: '2026-11-02T10:00:00'
    })
    mockWhatsNewEntries = [unreadEntry, readEntry, beforeWindowEntry]
    const inboxView = await readInbox('/notifications')
    expect(inboxView.sections.readWhatsNew.map(({id}) => id)).toEqual(['WhatsNew:readEntry'])
    expect(inboxView.rowIds).not.toContain('WhatsNew:beforeWindowEntry')
  })
})

describe('support conversations', () => {
  const acmeConversation = makeInboxSupportThread('supportThread:acme', {
    unreadCount: 2,
    searchText: 'Trial extension\nDone. Your trial is extended to Dec 14.\nMaya\nAcme'
  })
  const seenConversation = makeInboxSupportThread('supportThread:seen')
  const unreadEntry = makeInboxWhatsNewEntry('WhatsNew:unreadEntry', 'UNREAD')
  const getPinnedIds = (inboxView: InboxView) => inboxView.sections.pinned.map(({id}) => id)

  afterEach(() => {
    mockSupportThreads = []
    mockWhatsNewEntries = []
  })

  test('J/K starts at Pinned, then What’s new, Unread and Read', async () => {
    mockSupportThreads = [acmeConversation, seenConversation]
    mockWhatsNewEntries = [unreadEntry]
    const inboxView = await readInbox('/notifications')
    expect(inboxView.rowIds).toEqual([
      'supportThread:acme',
      'supportThread:seen',
      'WhatsNew:unreadEntry',
      'n2',
      'n3',
      'n1'
    ])
    expect(inboxView.rowKindById.get('supportThread:acme')).toBe('supportThread')
    expect(inboxView.rowKindById.get('supportThread:seen')).toBe('supportThread')
    expect(getIds(inboxView.displayedNotifications)).toEqual(['n2', 'n3', 'n1'])
  })

  test('the Organization filter offers Acme when its only item is a conversation, and keeps it', async () => {
    mockNotifications = [globexNotification]
    mockSupportThreads = [acmeConversation]
    const inboxView = await readInbox('/notifications?about=organization&orgId=o1')
    expect(inboxView.scopeOptionsByKind.organization).toEqual([
      {id: 'o1', name: 'Acme'},
      {id: 'o2', name: 'Globex'}
    ])
    expect(inboxView.filters).toEqual({query: '', scope: {kind: 'organization', id: 'o1'}})
    expect(inboxView.filteredByLabel).toBe('Filtered by Organization: Acme')
    expect(getPinnedIds(inboxView)).toEqual(['supportThread:acme'])
    expect(getIds(inboxView.displayedNotifications)).toEqual([])
  })

  test('a Team filter hides it', async () => {
    mockSupportThreads = [acmeConversation]
    const inboxView = await readInbox('/notifications?about=team&teamId=t1')
    expect(getPinnedIds(inboxView)).toEqual([])
    expect(inboxView.rowIds).toEqual(['n1'])
  })

  test('search finds a word from the last message', async () => {
    mockSupportThreads = [acmeConversation, seenConversation]
    const inboxView = await readInbox('/notifications?q=extended')
    expect(getPinnedIds(inboxView)).toEqual(['supportThread:acme'])
    expect(getIds(inboxView.displayedNotifications)).toEqual([])
  })

  test('unread messages count toward the empty pane and Mark all read, whatever the filter', async () => {
    mockNotifications = [acmeNotification]
    mockSupportThreads = [
      acmeConversation,
      makeInboxSupportThread('supportThread:one', {unreadCount: 1})
    ]
    const inboxView = await readInbox('/notifications?q=zebra')
    expect(inboxView.hasUnread).toBe(true)
    expect(inboxView.unreadSupportMessageCount).toBe(3)
  })

  test('a conversation opened while unread stays pinned for the visit once resolved and seen', async () => {
    mockSupportThreads = [makeInboxSupportThread('supportThread:opened', {unreadCount: 1})]
    probeSelectedId = 'supportThread:opened'
    const openedView = await readInbox('/notifications?supportThread=supportThread:opened')
    expect(openedView.selectedRowId).toBe('supportThread:opened')
    mockSupportThreads = [makeInboxSupportThread('supportThread:opened', {isOpen: false})]
    probeSelectedId = null
    await act(async () => rerenderProbe())
    expect(getPinnedIds(inboxViews.at(-1)!)).toEqual(['supportThread:opened'])
  })
})
