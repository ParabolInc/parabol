import '../../../../tiptap/extensions/__tests__/installHappyDom'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import {RouterProvider} from '@tanstack/react-router'
import {act, useSyncExternalStore} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {HistoryPage_viewer$key} from '../../../../__generated__/HistoryPage_viewer.graphql'
import type {NotificationScopeInput} from '../../../../__generated__/HistoryRouteQuery.graphql'
import type {useHistoryPageSearch_query$key} from '../../../../__generated__/useHistoryPageSearch_query.graphql'
import type {useHistoryRows_query$key} from '../../../../__generated__/useHistoryRows_query.graphql'
import useDocumentTitle from '../../../../hooks/useDocumentTitle'
import type {SupportStartOrg} from '../../../../hooks/useSupportStartOrgs'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import typeIntoInput from '../../../../utils/__tests__/typeIntoInput'
import sleep from '../../../../utils/sleep'
import makeInboxNotification from '../../__tests__/makeInboxNotification'
import pressLetterKey from '../../__tests__/pressLetterKey'
import getNotificationRowElementId from '../../getNotificationRowElementId'
import type {NotificationScope} from '../../getNotificationScope'
import type {NotificationBurst} from '../../groupNotificationBursts'
import NotificationsTabs, {HISTORY_TAB_ID} from '../../NotificationsTabs'
import type {ScopeOption} from '../../scope/ScopeFilterValue'
import HistoryPage from '../HistoryPage'
import type {
  HistoryMeetingRowData,
  HistoryRow,
  HistorySupportThreadRowData,
  HistoryWhatsNewRowData
} from '../HistoryRow'
import {getHistoryScopeVariables} from '../historyQueryVariables'

interface MockLoadedHistory {
  rows: readonly HistoryRow[]
  leftTeamNotificationIds: ReadonlySet<string>
}

const mockBreakpoint = {isWide: true}
const mockHistory: {
  shownHistory: MockLoadedHistory
  loadedScope: NotificationScopeInput | null
  pageOptions: readonly ScopeOption[]
  listeners: Set<() => void>
} = {
  shownHistory: {
    rows: [],
    leftTeamNotificationIds: new Set()
  },
  loadedScope: null,
  pageOptions: [],
  listeners: new Set()
}
const mockSearchPages = jest.fn()
const mockSupportStartOrgs: {startOrgs: SupportStartOrg[]} = {startOrgs: []}
const mockMeetingPaneMounts: string[] = []
const scrollIntoViewMock = jest.fn()
const originalScrollIntoView = HTMLElement.prototype.scrollIntoView

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../../../hooks/useBreakpoint', () => ({
  __esModule: true,
  default: () => mockBreakpoint.isWide
}))
jest.mock('../../../../hooks/useDocumentTitle', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../../../../hooks/useSupportStartOrgs', () => ({
  __esModule: true,
  default: () => mockSupportStartOrgs.startOrgs
}))
jest.mock('../useHistoryRows', () => ({
  __esModule: true,
  default: () => {
    const shownHistory: MockLoadedHistory = jest.requireActual('react').useSyncExternalStore(
      (onChange: () => void) => {
        mockHistory.listeners.add(onChange)
        return () => mockHistory.listeners.delete(onChange)
      },
      () => mockHistory.shownHistory
    )
    return {
      ...shownHistory,
      viewerTeamIds: new Set(['team1', 'team2']),
      hasNext: false,
      isLoadingNext: false,
      loadNext: () => {}
    }
  }
}))
jest.mock('../useHistoryPageSearch', () => ({
  __esModule: true,
  default: () => {
    const pageOptions: readonly ScopeOption[] = jest.requireActual('react').useSyncExternalStore(
      (onChange: () => void) => {
        mockHistory.listeners.add(onChange)
        return () => mockHistory.listeners.delete(onChange)
      },
      () => mockHistory.pageOptions
    )
    return {pageOptions, newestPageOptions: [], searchPages: mockSearchPages}
  }
}))
jest.mock('../HistoryList', () => ({
  __esModule: true,
  default: ({
    historyRows,
    selectedId,
    isFiltered,
    onClearFilters
  }: {
    historyRows: {rows: readonly {id: string}[]}
    selectedId: string | null
    isFiltered: boolean
    onClearFilters: () => void
  }) => (
    <>
      History rows
      {isFiltered && (
        <button type='button' onClick={onClearFilters}>
          Clear filters
        </button>
      )}
      {historyRows.rows.map(({id}) => (
        <a
          key={id}
          id={`notification-row-${id}`}
          href={`#${id}`}
          aria-current={id === selectedId ? 'page' : undefined}
        >
          {id}
        </a>
      ))}
    </>
  )
}))
jest.mock('../../pane/usePreloadPaneNeighbours', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../../pane/NotificationDetailPaneRoot', () => ({
  __esModule: true,
  default: ({notificationId, burst}: {notificationId: string; burst: NotificationBurst | null}) => (
    <div data-pane={notificationId} data-burst={burst?.notificationIds.join(',') ?? ''} />
  )
}))
jest.mock('../../whatsNew/WhatsNewPaneRoot', () => ({
  __esModule: true,
  default: ({whatsNewEntryId}: {whatsNewEntryId: string}) => (
    <div data-whats-new-pane={whatsNewEntryId} />
  )
}))
jest.mock('../../support/SupportThreadPaneRoot', () => ({
  __esModule: true,
  default: ({supportThreadId}: {supportThreadId: string}) => (
    <div data-support-thread-pane={supportThreadId} />
  )
}))
jest.mock('../PastMeetingPaneRoot', () => ({
  __esModule: true,
  default: ({timelineEventId}: {timelineEventId: string}) => {
    const {useEffect} = jest.requireActual('react')
    useEffect(() => {
      mockMeetingPaneMounts.push(timelineEventId)
    }, [])
    return <div data-meeting-pane={timelineEventId} />
  }
}))

const viewer: {
  unreadNotificationCount: number
  organizations: {id: string; name: string}[]
  historyTeams: {id: string; name: string; isArchived: boolean; isViewerOnTeam: boolean}[]
  supportThreads: {id: string}[]
} = {
  unreadNotificationCount: 3,
  organizations: [{id: 'o1', name: 'Acme'}],
  historyTeams: [
    {id: 'team1', name: 'C Team', isArchived: false, isViewerOnTeam: true},
    {id: 'team2', name: 'Ops', isArchived: false, isViewerOnTeam: true}
  ],
  supportThreads: []
}
const viewerRef = viewer as unknown as HistoryPage_viewer$key
const queryRef = {} as unknown as useHistoryRows_query$key & useHistoryPageSearch_query$key

const subscribeToMockHistory = (onChange: () => void) => {
  mockHistory.listeners.add(onChange)
  return () => mockHistory.listeners.delete(onChange)
}

const HistoryPageAtLoadedScope = () => {
  const loadedScope = useSyncExternalStore(subscribeToMockHistory, () => mockHistory.loadedScope)
  return <HistoryPage queryRef={queryRef} viewerRef={viewerRef} loadedScope={loadedScope} />
}

const getUrlScope = (entry: string) =>
  getHistoryScopeVariables(Object.fromEntries(new URLSearchParams(entry.split('?')[1] ?? ''))).scope

const designResearchOps = {
  notificationIds: ['k1', 'k2', 'k3'],
  unreadIds: [],
  teamNames: ['Design', 'Research', 'Ops']
}

const makeTimelineEventRef = (id: string) =>
  Object.assign(
    {
      ' $fragmentSpreads': {HistoryMeetingRow_timelineEvent: true}
    } as const,
    {id}
  )

const makeMeetingRow = (id: string): HistoryMeetingRowData => ({
  kind: 'meeting',
  id,
  createdAt: '2026-12-04T11:00:00.000Z',
  burstCandidate: null,
  burst: null,
  scope: {kind: 'team', option: {id: 'team1', name: 'C Team'}},
  timelineEventRef: makeTimelineEventRef(id)
})

const makeWhatsNewRow = (id: string): HistoryWhatsNewRowData => ({
  kind: 'whatsNew',
  id,
  createdAt: '2026-12-04T10:30:00.000Z',
  burstCandidate: null,
  burst: null,
  scope: null,
  whatsNewEntryRef: Object.assign(
    {
      ' $fragmentSpreads': {WhatsNewListRow_whatsNewEntry: true}
    } as const,
    {id}
  )
})

const makeSupportThreadRow = (id: string): HistorySupportThreadRowData => ({
  kind: 'supportThread',
  id,
  createdAt: '2026-12-04T10:45:00',
  burstCandidate: null,
  burst: null,
  scope: {kind: 'organization', option: {id: 'o1', name: 'Acme'}},
  supportThreadRef: Object.assign(
    {
      ' $fragmentSpreads': {SupportThreadListRow_thread: true}
    } as const,
    {id}
  )
})

const makeNotificationRow = (id: string, burst: NotificationBurst | null = null): HistoryRow => ({
  ...makeInboxNotification(id, 'READ', {burst}),
  kind: 'notification'
})

const loadedHistory = (
  rows: HistoryRow[],
  {leftTeamNotificationIds = []}: {leftTeamNotificationIds?: string[]} = {}
): MockLoadedHistory => ({
  rows,
  leftTeamNotificationIds: new Set(leftTeamNotificationIds)
})

const historyWithEverything = () =>
  loadedHistory(
    [
      makeMeetingRow('event1'),
      makeNotificationRow('k1', designResearchOps),
      makeNotificationRow('n1')
    ],
    {leftTeamNotificationIds: ['n9']}
  )

let root: Root
let container: HTMLElement
let consoleError: jest.SpyInstance

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
  HTMLElement.prototype.scrollIntoView = scrollIntoViewMock
})

afterAll(async () => {
  HTMLElement.prototype.scrollIntoView = originalScrollIntoView
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  scrollIntoViewMock.mockClear()
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  mockBreakpoint.isWide = true
  mockHistory.shownHistory = loadedHistory([])
  mockHistory.pageOptions = []
  mockSearchPages.mockClear()
  mockMeetingPaneMounts.length = 0
  viewer.supportThreads = []
  mockSupportStartOrgs.startOrgs = []
  Reflect.deleteProperty(happyWindow, '__ACTION__')
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  try {
    await act(async () => root.unmount())
    destroyTestRouters()
    container.remove()
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

const renderAt = async (initialEntry: string, loadedScope = getUrlScope(initialEntry)) => {
  mockHistory.loadedScope = loadedScope
  const router = createTestRouter({
    routes: {
      '/notifications': <NotificationsTabs selectedTab='inbox' unreadCount={3} />,
      '/notifications/history': <HistoryPageAtLoadedScope />
    },
    initialEntry
  })
  await act(async () => {
    root.render(
      <RadixTooltip.Provider>
        <RouterProvider router={router} />
      </RadixTooltip.Provider>
    )
    await sleep(10)
  })
  return {router}
}

const changeHistory = async (
  nextHistory: MockLoadedHistory,
  loadedScope = mockHistory.loadedScope
) => {
  mockHistory.shownHistory = nextHistory
  mockHistory.loadedScope = loadedScope
  await act(async () => {
    mockHistory.listeners.forEach((notify) => notify())
    await sleep(10)
  })
}

const getTab = (label: string) =>
  Array.from(container.querySelectorAll<HTMLAnchorElement>('[role=tab]')).find(({textContent}) =>
    textContent?.startsWith(label)
  )!

const getListColumn = () => container.querySelector('section')!
const getPaneColumn = () => container.querySelector('section + div')!
const getPaneFrame = () => getPaneColumn().firstElementChild!.lastElementChild!
const getRow = (id: string) =>
  container.querySelector<HTMLElement>(`#${getNotificationRowElementId(id)}`)
const getSelectedRowIds = () =>
  Array.from(container.querySelectorAll('[aria-current=page]')).map(({textContent}) => textContent)
const getPane = () => container.querySelector('[data-pane]')
const getMeetingPane = () => container.querySelector('[data-meeting-pane]')

test('from the Inbox, clicking the History tab lands with focus on the History tab', async () => {
  const {router} = await renderAt('/notifications')
  const inboxHistoryTab = getTab('History')
  act(() => inboxHistoryTab.focus())
  await act(async () => {
    inboxHistoryTab.click()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe('/notifications/history')
  const historyTab = getTab('History')
  expect(historyTab).not.toBe(inboxHistoryTab)
  expect(historyTab.id).toBe(HISTORY_TAB_ID)
  expect(historyTab.getAttribute('aria-selected')).toBe('true')
  expect(document.activeElement).toBe(historyTab)
})

test('clicking the selected History tab stays put, with nothing picked', async () => {
  const {router} = await renderAt('/notifications/history')
  const {href, state} = router.state.location
  const historyLength = router.history.length
  await act(async () => {
    getTab('History').click()
    await sleep(10)
  })
  expect(router.state.location.href).toBe(href)
  expect(router.state.location.state).toEqual(state)
  expect(router.history.length).toBe(historyLength)
  expect(container.textContent).toContain('Pick anything on the left to see it here.')
})

test('arriving at History some other way leaves focus alone', async () => {
  await renderAt('/notifications/history')
  expect(getTab('History').getAttribute('aria-selected')).toBe('true')
  expect(document.activeElement).toBe(document.body)
})

test('the Inbox tab keeps its unread count on History', async () => {
  await renderAt('/notifications/history')
  expect(getTab('Inbox').textContent).toContain('3')
})

test('the History panel is labelled by its tab', async () => {
  await renderAt('/notifications/history')
  const panel = container.querySelector('[role=tabpanel]')!
  expect(panel.getAttribute('aria-labelledby')).toBe(HISTORY_TAB_ID)
  expect(document.getElementById(panel.getAttribute('aria-labelledby')!)).toBe(getTab('History'))
  expect(panel.textContent).toBe('History rows')
})

test('wide with nothing picked asks the viewer to pick anything', async () => {
  await renderAt('/notifications/history')
  expect(container.querySelector('h1')!.textContent).toBe('Notifications')
  expect(getPaneColumn().textContent).toBe('Pick anything on the left to see it here.')
  expect(getPane()).toBeNull()
  expect(getMeetingPane()).toBeNull()
})

test('below the wide layout there is no prompt', async () => {
  mockBreakpoint.isWide = false
  await renderAt('/notifications/history')
  expect(container.textContent).not.toContain('Pick anything')
  expect(getListColumn().classList.contains('hidden')).toBe(false)
  expect(getPaneColumn().classList.contains('hidden')).toBe(true)
})

test('names the page History in the browser tab', async () => {
  await renderAt('/notifications/history')
  expect(useDocumentTitle).toHaveBeenCalledWith('History | Parabol', 'History')
})

test('a notification param opens that notification’s pane in the pane frame', async () => {
  mockHistory.shownHistory = historyWithEverything()
  await renderAt('/notifications/history?notification=n1')
  expect(getPane()!.getAttribute('data-pane')).toBe('n1')
  expect(getPane()!.getAttribute('data-burst')).toBe('')
  expect(getSelectedRowIds()).toEqual(['n1'])
  const frame = getPane()!.parentElement!
  expect(frame).toBe(getPaneFrame())
  expect(frame.className).toBe(
    'mx-auto flex w-full max-w-180 flex-1 flex-col px-4 sidebar-left:px-8 pt-6 sidebar-left:pt-8 pb-12 sidebar-left:pb-16'
  )
  expect(container.textContent).not.toContain('Pick anything')
})

test('an older burst member’s id selects the burst row and hands the pane its burst', async () => {
  mockHistory.shownHistory = historyWithEverything()
  await renderAt('/notifications/history?notification=k3')
  expect(getSelectedRowIds()).toEqual(['k1'])
  expect(getPane()!.getAttribute('data-pane')).toBe('k3')
  expect(getPane()!.getAttribute('data-burst')).toBe('k1,k2,k3')
})

test.each([
  {where: 'among the rows', meetingId: 'event1', selectedRowIds: ['event1']},
  {where: 'beyond the loaded rows', meetingId: 'olderEvent', selectedRowIds: []}
])(
  'a meeting param $where opens that meeting’s own pane in the pane frame',
  async ({meetingId, selectedRowIds}) => {
    mockHistory.shownHistory = historyWithEverything()
    await renderAt(`/notifications/history?meeting=${meetingId}`)
    expect(getMeetingPane()!.getAttribute('data-meeting-pane')).toBe(meetingId)
    expect(getPane()).toBeNull()
    expect(getSelectedRowIds()).toEqual(selectedRowIds)
    expect(getMeetingPane()!.parentElement).toBe(getPaneFrame())
    expect(container.textContent).not.toContain('That meeting was not found.')
  }
)

test('?whatsNew= opens the What’s new pane', async () => {
  mockHistory.shownHistory = historyWithEverything()
  await renderAt('/notifications/history?whatsNew=WhatsNew:fixtureEntry')
  const whatsNewPane = container.querySelector('[data-whats-new-pane]')!
  expect(whatsNewPane.getAttribute('data-whats-new-pane')).toBe('WhatsNew:fixtureEntry')
  expect(whatsNewPane.parentElement).toBe(getPaneFrame())
  expect(getPane()).toBeNull()
  expect(container.textContent).not.toContain('That notification was not found.')
})

test('mounts the conversation Root with the id', async () => {
  mockHistory.shownHistory = historyWithEverything()
  await renderAt('/notifications/history?supportThread=supportThread1')
  expect(getPaneFrame().firstElementChild!.getAttribute('data-support-thread-pane')).toBe(
    'supportThread1'
  )
  expect(getPane()).toBeNull()
  expect(getSelectedRowIds()).toEqual([])
})

test('an event archived from its pane leaves the list while its pane stays', async () => {
  mockHistory.shownHistory = historyWithEverything()
  await renderAt('/notifications/history?meeting=event1')
  const meetingPane = getMeetingPane()!
  await changeHistory(
    loadedHistory([makeNotificationRow('k1', designResearchOps), makeNotificationRow('n1')])
  )
  expect(getRow('event1')).toBeNull()
  expect(getMeetingPane()).toBe(meetingPane)
  expect(meetingPane.getAttribute('data-meeting-pane')).toBe('event1')
  expect(mockMeetingPaneMounts).toEqual(['event1'])
})

test('below the wide layout the notification-not-found message takes focus, once per notification param', async () => {
  mockBreakpoint.isWide = false
  mockHistory.shownHistory = loadedHistory([makeNotificationRow('n1')], {
    leftTeamNotificationIds: ['n8', 'n9']
  })
  const {router} = await renderAt('/notifications/history?notification=n9')
  const message = getPaneFrame().firstElementChild!
  expect(document.activeElement).toBe(message)
  expect(message.textContent).toBe('That notification was not found.')
  expect(message.getAttribute('tabindex')).toBe('-1')
  act(() => getPaneColumn().querySelector('a')!.focus())
  await act(async () => {
    await router.navigate({to: '/notifications/history', search: {notification: 'n8'}})
    await sleep(10)
  })
  expect(document.activeElement).toBe(getPaneFrame().firstElementChild)
})

test('at the wide layout the notification-not-found message leaves focus alone', async () => {
  mockHistory.shownHistory = historyWithEverything()
  await renderAt('/notifications/history?notification=n9')
  expect(getPaneFrame().firstElementChild!.textContent).toBe('That notification was not found.')
  expect(document.activeElement).toBe(document.body)
})

test('a mention from a team the viewer left says the notification was not found', async () => {
  mockHistory.shownHistory = historyWithEverything()
  await renderAt('/notifications/history?notification=n9')
  expect(getPaneFrame().firstElementChild!.textContent).toBe('That notification was not found.')
  expect(getPane()).toBeNull()
})

const hintLine = 'Press J and K to move through History.'

test.each([
  {item: 'a notification', entry: '/notifications/history?notification=n1'},
  {item: 'a meeting', entry: '/notifications/history?meeting=event1'},
  {item: 'a meeting beyond the loaded rows', entry: '/notifications/history?meeting=olderEvent'}
])('with $item open the pane’s foot reads the History J and K hint', async ({entry}) => {
  mockHistory.shownHistory = historyWithEverything()
  await renderAt(entry)
  const hint = getPaneFrame().lastElementChild!
  expect(hint.textContent).toBe(hintLine)
  expect(hint.className).toBe('mt-6 hidden text-fg-muted text-xs md:mb-auto md:block')
  expect(Array.from(hint.querySelectorAll('kbd'), ({textContent}) => textContent)).toEqual([
    'J',
    'K'
  ])
})

test('with a conversation open there is no hint, so its reply box ends the pane', async () => {
  mockHistory.shownHistory = historyWithEverything()
  await renderAt('/notifications/history?supportThread=supportThread1')
  expect(container.querySelector('kbd')).toBeNull()
  expect(getPaneFrame().lastElementChild!.getAttribute('data-support-thread-pane')).toBe(
    'supportThread1'
  )
})

test('with nothing picked there is no hint', async () => {
  mockHistory.shownHistory = historyWithEverything()
  await renderAt('/notifications/history')
  expect(container.querySelector('kbd')).toBeNull()
  expect(container.textContent).not.toContain('Press J and K')
})

test('J from nothing selects the first row, a meeting, by replace at the wide layout', async () => {
  mockHistory.shownHistory = historyWithEverything()
  const {router} = await renderAt('/notifications/history')
  await pressLetterKey('j')
  expect(router.state.location.href).toBe('/notifications/history?meeting=event1')
  expect(router.history.length).toBe(1)
  expect(getSelectedRowIds()).toEqual(['event1'])
  expect(getMeetingPane()!.getAttribute('data-meeting-pane')).toBe('event1')
})

test('K from nothing also selects the first row', async () => {
  mockHistory.shownHistory = historyWithEverything()
  const {router} = await renderAt('/notifications/history')
  await pressLetterKey('k')
  expect(router.state.location.href).toBe('/notifications/history?meeting=event1')
})

test('J and K across a meeting row and notification rows write the right param and clear the other', async () => {
  mockHistory.shownHistory = historyWithEverything()
  const {router} = await renderAt('/notifications/history?meeting=event1')
  const hrefs: string[] = []
  for (const key of ['j', 'j', 'k', 'k']) {
    await pressLetterKey(key)
    hrefs.push(router.state.location.href)
  }
  expect(hrefs).toEqual([
    '/notifications/history?notification=k1',
    '/notifications/history?notification=n1',
    '/notifications/history?notification=k1',
    '/notifications/history?meeting=event1'
  ])
  expect(router.history.length).toBe(1)
  expect(getSelectedRowIds()).toEqual(['event1'])
})

test('J onto a What’s new row writes whatsNew and clears notification', async () => {
  mockHistory.shownHistory = loadedHistory([
    makeNotificationRow('n1'),
    makeWhatsNewRow('WhatsNew:fixtureEntry'),
    makeMeetingRow('event1')
  ])
  const {router} = await renderAt('/notifications/history?notification=n1')
  await pressLetterKey('j')
  expect(router.state.location.href).toBe('/notifications/history?whatsNew=WhatsNew%3AfixtureEntry')
  expect(router.state.location.search).toEqual({whatsNew: 'WhatsNew:fixtureEntry'})
  expect(router.history.length).toBe(1)
  expect(getSelectedRowIds()).toEqual(['WhatsNew:fixtureEntry'])
  expect(getPane()).toBeNull()
  expect(
    container.querySelector('[data-whats-new-pane]')!.getAttribute('data-whats-new-pane')
  ).toBe('WhatsNew:fixtureEntry')
  await pressLetterKey('j')
  expect(router.state.location.search).toEqual({meeting: 'event1'})
})

test('J/K across a conversation row selects ?supportThread=', async () => {
  mockHistory.shownHistory = loadedHistory([
    makeNotificationRow('n1'),
    makeSupportThreadRow('supportThread:open'),
    makeMeetingRow('event1')
  ])
  const {router} = await renderAt('/notifications/history?notification=n1')
  await pressLetterKey('j')
  expect(router.state.location.search).toEqual({supportThread: 'supportThread:open'})
  expect(router.history.length).toBe(1)
  expect(getSelectedRowIds()).toEqual(['supportThread:open'])
  expect(
    container.querySelector('[data-support-thread-pane]')!.getAttribute('data-support-thread-pane')
  ).toBe('supportThread:open')
  await pressLetterKey('j')
  expect(router.state.location.search).toEqual({meeting: 'event1'})
  await pressLetterKey('k')
  expect(router.state.location.search).toEqual({supportThread: 'supportThread:open'})
  await pressLetterKey('k')
  expect(router.state.location.search).toEqual({notification: 'n1'})
})

test('J from an older burst member’s id moves past the whole burst row', async () => {
  mockHistory.shownHistory = historyWithEverything()
  const {router} = await renderAt('/notifications/history?notification=k3')
  await pressLetterKey('j')
  expect(router.state.location.href).toBe('/notifications/history?notification=n1')
  await pressLetterKey('k')
  expect(router.state.location.href).toBe('/notifications/history?notification=k1')
  expect(getSelectedRowIds()).toEqual(['k1'])
})

test.each([
  {end: 'J at the last loaded row', key: 'j', entry: '?notification=n1'},
  {end: 'K at the first row', key: 'k', entry: '?meeting=event1'}
])('$end stays put', async ({key, entry}) => {
  mockHistory.shownHistory = historyWithEverything()
  const {router} = await renderAt(`/notifications/history${entry}`)
  const locationKey = router.state.location.state.__TSR_key
  await pressLetterKey(key)
  expect(router.state.location.href).toBe(`/notifications/history${entry}`)
  expect(router.state.location.state.__TSR_key).toBe(locationKey)
  expect(scrollIntoViewMock).not.toHaveBeenCalled()
})

test('J and K do nothing in an empty History', async () => {
  const {router} = await renderAt('/notifications/history')
  await pressLetterKey('j')
  await pressLetterKey('k')
  expect(router.state.location.href).toBe('/notifications/history')
})

test('below the wide layout J pushes from nothing, then replaces once an item is open', async () => {
  mockBreakpoint.isWide = false
  mockHistory.shownHistory = historyWithEverything()
  const {router} = await renderAt('/notifications/history')
  await pressLetterKey('j')
  expect(router.state.location.href).toBe('/notifications/history?meeting=event1')
  expect(router.history.length).toBe(2)
  await pressLetterKey('j')
  expect(router.state.location.href).toBe('/notifications/history?notification=k1')
  expect(router.history.length).toBe(2)
})

test.each(['menu', 'dialog', 'alertdialog'])(
  'skips J and K while a menu or dialog is open (%s)',
  async (role) => {
    mockHistory.shownHistory = historyWithEverything()
    const {router} = await renderAt('/notifications/history?meeting=event1')
    const overlay = document.createElement('div')
    overlay.setAttribute('role', role)
    document.body.appendChild(overlay)
    await pressLetterKey('j')
    await pressLetterKey('k')
    expect(router.state.location.href).toBe('/notifications/history?meeting=event1')
    overlay.remove()
    await pressLetterKey('j')
    expect(router.state.location.href).toBe('/notifications/history?notification=k1')
  }
)

test('focus follows the selection when a row had it', async () => {
  mockHistory.shownHistory = historyWithEverything()
  await renderAt('/notifications/history?meeting=event1')
  act(() => getRow('event1')!.focus())
  await pressLetterKey('j')
  expect(document.activeElement).toBe(getRow('k1'))
  expect(scrollIntoViewMock).toHaveBeenCalledWith({block: 'nearest'})
  expect(scrollIntoViewMock.mock.contexts.at(-1)).toBe(getRow('k1'))
})

test('focus moves from inside the pane to the new row', async () => {
  mockHistory.shownHistory = historyWithEverything()
  await renderAt('/notifications/history?notification=k1')
  const pane = container.querySelector<HTMLElement>('[data-pane]')!
  pane.setAttribute('tabindex', '-1')
  act(() => pane.focus())
  expect(document.activeElement).toBe(pane)
  await pressLetterKey('j')
  expect(document.activeElement).toBe(getRow('n1'))
})

test('the scroll follows and focus is left alone when no row or pane had it', async () => {
  mockHistory.shownHistory = historyWithEverything()
  await renderAt('/notifications/history?meeting=event1')
  await pressLetterKey('j')
  expect(document.activeElement).toBe(document.body)
  expect(scrollIntoViewMock).toHaveBeenCalledWith({block: 'nearest'})
  expect(scrollIntoViewMock.mock.contexts.at(-1)).toBe(getRow('k1'))
})

test.each([
  {param: 'meeting', id: 'event1'},
  {param: 'notification', id: 'n1'}
])(
  'below the wide layout a $param hides the list, and the History back link returns to it with that row focused',
  async ({param, id}) => {
    mockBreakpoint.isWide = false
    mockHistory.shownHistory = historyWithEverything()
    const {router} = await renderAt(`/notifications/history?${param}=${id}`)
    expect(getListColumn().classList.contains('hidden')).toBe(true)
    expect(getPaneColumn().classList.contains('hidden')).toBe(false)
    const backLink = getPaneColumn().querySelector('a')!
    expect(backLink.textContent).toBe('Back to History')
    expect(backLink.querySelector('.sr-only')!.textContent).toBe('Back to ')
    expect(backLink.getAttribute('href')).toBe('/notifications/history')
    await act(async () => {
      backLink.click()
      await sleep(10)
    })
    expect(router.state.location.href).toBe('/notifications/history')
    expect(getListColumn().classList.contains('hidden')).toBe(false)
    expect(getPaneColumn().classList.contains('hidden')).toBe(true)
    expect(document.activeElement).toBe(getRow(id))
  }
)

test('at the wide layout the back link is hidden by its wrapper', async () => {
  mockHistory.shownHistory = historyWithEverything()
  await renderAt('/notifications/history?meeting=event1')
  const backLink = getPaneColumn().querySelector('a')!
  expect(backLink.parentElement!.className).toBe('sidebar-left:hidden px-4 pt-4')
})

const makeScopedNotificationRow = (id: string, scope: NotificationScope | null): HistoryRow => ({
  ...makeInboxNotification(id, 'READ', {scope}),
  kind: 'notification'
})

const historyAboutEveryKind = () =>
  loadedHistory([
    makeMeetingRow('event1'),
    makeScopedNotificationRow('teamNote', {kind: 'team', option: {id: 'team2', name: 'Ops'}}),
    makeScopedNotificationRow('pageNote', {kind: 'page', option: {id: 'p1', name: 'Roadmap'}}),
    makeScopedNotificationRow('orgNote', {kind: 'organization', option: null}),
    makeScopedNotificationRow('unscopedNote', null)
  ])

const getShownRowIds = () =>
  Array.from(container.querySelectorAll('[role=tabpanel] a')).map(({textContent}) => textContent)

test('the filter bar sits under the header, above the list', async () => {
  await renderAt('/notifications/history')
  const [header, filterBar, panel] = Array.from(getListColumn().children)
  expect(header!.querySelector('[role=tablist]')).not.toBeNull()
  expect(filterBar!.querySelector('[aria-label="Show items about"]')).not.toBeNull()
  expect(panel!.getAttribute('role')).toBe('tabpanel')
})

const getPillNames = () =>
  Array.from(container.querySelectorAll('[aria-label="Show items about"] button')).map(
    ({textContent}) => textContent
  )

const fourPills = ['All', 'Org', 'Team', 'Page']

test.each([
  {
    case: 'chat on with a conversation shows it',
    isChatEnabled: true,
    supportThreads: [{id: 'supportThread:1'}],
    pillNames: [...fourPills, 'Support']
  },
  {
    case: 'chat on with no conversation hides it',
    isChatEnabled: true,
    supportThreads: [],
    pillNames: fourPills
  },
  {
    case: 'chat off with a conversation hides it',
    isChatEnabled: false,
    supportThreads: [{id: 'supportThread:1'}],
    pillNames: fourPills
  }
])('the Support pill: $case', async ({isChatEnabled, supportThreads, pillNames}) => {
  Object.assign(happyWindow, {__ACTION__: {SUPPORT_CHAT_ENABLED: isChatEnabled}})
  viewer.supportThreads = supportThreads
  await renderAt('/notifications/history')
  expect(getPillNames()).toEqual(pillNames)
})

test('a Support URL with no conversation stays on Support, filtered, without a pill or a redirect', async () => {
  Object.assign(happyWindow, {__ACTION__: {SUPPORT_CHAT_ENABLED: true}})
  const {router} = await renderAt('/notifications/history?about=support')
  expect(getPillNames()).toEqual(fourPills)
  expect(router.state.location.search).toEqual({about: 'support'})
  expect(getUrlScope('/notifications/history?about=support')).toEqual({supportThreads: true})
  expect(
    Array.from(container.querySelectorAll('button')).some(
      ({textContent}) => textContent === 'Clear filters'
    )
  ).toBe(true)
})

test.each([
  {
    about: 'all',
    search: '',
    shownIds: ['event1', 'teamNote', 'pageNote', 'orgNote', 'unscopedNote']
  },
  {about: 'team', search: '?about=team', shownIds: ['event1', 'teamNote']},
  {about: 'page', search: '?about=page', shownIds: ['pageNote']},
  {about: 'organization', search: '?about=organization', shownIds: ['orgNote']}
])('a kind with no id keeps only the rows about that kind ($about)', async ({search, shownIds}) => {
  mockHistory.shownHistory = historyAboutEveryKind()
  await renderAt(`/notifications/history${search}`)
  expect(getShownRowIds()).toEqual(shownIds)
})

test('with an id the server already filtered, so every row passes untouched', async () => {
  mockHistory.shownHistory = historyAboutEveryKind()
  await renderAt('/notifications/history?about=team&teamId=team1')
  expect(getShownRowIds()).toEqual(['event1', 'teamNote', 'pageNote', 'orgNote', 'unscopedNote'])
})

test('J moves only through the rows the kind keeps', async () => {
  mockHistory.shownHistory = historyAboutEveryKind()
  const {router} = await renderAt('/notifications/history?about=team&meeting=event1')
  await pressLetterKey('j')
  expect(router.state.location.search).toEqual({about: 'team', notification: 'teamNote'})
  await pressLetterKey('j')
  expect(router.state.location.search).toEqual({about: 'team', notification: 'teamNote'})
})

test('Clear filters returns to All, keeps the selection, and puts focus on the All pill', async () => {
  mockHistory.shownHistory = historyAboutEveryKind()
  const {router} = await renderAt('/notifications/history?about=page&notification=pageNote')
  const clearButton = Array.from(container.querySelectorAll('button')).find(
    ({textContent}) => textContent === 'Clear filters'
  )!
  await act(async () => {
    clearButton.click()
    await sleep(10)
  })
  expect(router.state.location.search).toEqual({notification: 'pageNote'})
  expect(router.history.length).toBe(1)
  const allPill = container.querySelector('[aria-label="Show items about"] button')!
  expect(allPill.textContent).toBe('All')
  expect(allPill.getAttribute('aria-pressed')).toBe('true')
  expect(document.activeElement).toBe(allPill)
})

const getFilterBarText = () => getListColumn().children[1]!.textContent
const getPressedPill = () =>
  container.querySelector('[aria-label="Show items about"] [aria-pressed=true]')!.textContent
const moveUrlTo = (router: Awaited<ReturnType<typeof renderAt>>['router'], search: object) =>
  act(async () => {
    await router.navigate({to: '/notifications/history', search, replace: true})
    await sleep(10)
  })

const getPickerLabel = () =>
  container.querySelector('button[aria-haspopup="menu"] span.truncate')!.textContent
const getListPanel = () => container.querySelector('[role=tabpanel]')!
const isListBusy = () => getListPanel().getAttribute('aria-busy') === 'true'
const getButtonNamed = (name: string) =>
  Array.from(container.querySelectorAll('button')).find(({textContent}) => textContent === name)
const getPill = (name: string) =>
  Array.from(
    container.querySelectorAll<HTMLButtonElement>('[aria-label="Show items about"] button')
  ).find(({textContent}) => textContent === name)!
const getMenu = () => document.querySelector<HTMLElement>('[role=menu]')
const getMenuItem = (name: string) =>
  Array.from(document.querySelectorAll<HTMLElement>('[role=menuitemradio]')).find(
    ({textContent}) => textContent === name
  )!
const clickAndSettle = (element: HTMLElement) =>
  act(async () => {
    element.click()
    await sleep(60)
  })

test('a team picked while the kind’s rows still show is named at once, over the kind’s rows, busy until the team’s rows land', async () => {
  mockHistory.shownHistory = historyAboutEveryKind()
  const {router} = await renderAt('/notifications/history?about=team')
  await clickAndSettle(getPill('Team'))
  await clickAndSettle(getMenuItem('C Team'))
  expect(router.state.location.search).toEqual({about: 'team', teamId: 'team1'})
  expect(getPickerLabel()).toBe('C Team')
  expect(getShownRowIds()).toEqual(['event1', 'teamNote'])
  expect(isListBusy()).toBe(true)
  expect(getListPanel().classList.contains('opacity-50')).toBe(true)
  await changeHistory(loadedHistory([makeMeetingRow('event1')]), {teamIds: ['team1']})
  expect(getShownRowIds()).toEqual(['event1'])
  expect(getPickerLabel()).toBe('C Team')
  expect(isListBusy()).toBe(false)
  expect(getListPanel().classList.contains('opacity-50')).toBe(false)
})

test('a second team picked is named at once while the first team’s rows stay, busy, until the second team’s rows land', async () => {
  mockHistory.shownHistory = loadedHistory([makeMeetingRow('event1')])
  const {router} = await renderAt('/notifications/history?about=team&teamId=team1')
  expect(isListBusy()).toBe(false)
  await moveUrlTo(router, {about: 'team', teamId: 'team2'})
  expect(getPickerLabel()).toBe('Ops')
  expect(getShownRowIds()).toEqual(['event1'])
  expect(isListBusy()).toBe(true)
  await changeHistory(loadedHistory([makeNotificationRow('n1')]), {teamIds: ['team2']})
  expect(getShownRowIds()).toEqual(['n1'])
  expect(isListBusy()).toBe(false)
})

test('Clear filters on an empty team presses All at once while the list keeps its Clear filters, until everything lands', async () => {
  const {router} = await renderAt('/notifications/history?about=team&teamId=team1')
  await clickAndSettle(getButtonNamed('Clear filters')!)
  expect(router.state.location.search).toEqual({})
  expect(getPressedPill()).toBe('All')
  expect(getButtonNamed('Clear filters')).toBeDefined()
  expect(container.textContent).not.toContain('Nothing here yet')
  expect(isListBusy()).toBe(true)
  await changeHistory(historyWithEverything(), null)
  expect(getButtonNamed('Clear filters')).toBeUndefined()
  expect(getPressedPill()).toBe('All')
  expect(isListBusy()).toBe(false)
})

test('Team right after Clear filters opens the Team picker, which stays open when the rows land', async () => {
  const {router} = await renderAt('/notifications/history?about=team&teamId=team1')
  await clickAndSettle(getButtonNamed('Clear filters')!)
  await clickAndSettle(getPill('Team'))
  expect(router.state.location.search).toEqual({about: 'team'})
  expect(getPressedPill()).toBe('Team')
  expect(getMenu()!.getAttribute('aria-label')).toBe('Teams')
  await changeHistory(historyWithEverything(), null)
  expect(getMenu()!.getAttribute('aria-label')).toBe('Teams')
  expect(router.state.location.search).toEqual({about: 'team'})
})

test('a Page found only by search stays picked, by name, after its rows land', async () => {
  mockHistory.pageOptions = [{id: 'p7', name: 'Launch notes', detail: null, isLocked: false}]
  const {router} = await renderAt('/notifications/history?about=page')
  await clickAndSettle(getPill('Page'))
  await clickAndSettle(getMenuItem('Launch notes'))
  expect(router.state.location.search).toEqual({about: 'page', pageId: 'p7'})
  expect(getPickerLabel()).toBe('Launch notes')
  mockHistory.pageOptions = []
  await changeHistory(loadedHistory([]), {pageIds: ['p7']})
  expect(router.state.location.search).toEqual({about: 'page', pageId: 'p7'})
  expect(router.history.length).toBe(1)
  expect(getPickerLabel()).toBe('Launch notes')
})

test('typing in the Page picker searches Pages', async () => {
  await renderAt('/notifications/history?about=page')
  await clickAndSettle(getPill('Page'))
  await act(async () => typeIntoInput(document.querySelector('input[name="search"]')!, 'road'))
  expect(mockSearchPages).toHaveBeenLastCalledWith('road')
})

test('a picked Page its rows don’t know yet is not healed while the previous Page’s rows show', async () => {
  const {router} = await renderAt('/notifications/history?about=page&pageId=pNew', {
    pageIds: ['pOld']
  })
  expect(router.state.location.search).toEqual({about: 'page', pageId: 'pNew'})
  expect(router.history.length).toBe(1)
  await changeHistory(
    loadedHistory([
      makeScopedNotificationRow('pageNote', {kind: 'page', option: {id: 'pNew', name: 'Fresh'}})
    ]),
    {pageIds: ['pNew']}
  )
  expect(router.state.location.search).toEqual({about: 'page', pageId: 'pNew'})
  expect(getFilterBarText()).toContain('Fresh')
})

const expectMeetingPaneKept = () => {
  expect(getMeetingPane()!.getAttribute('data-meeting-pane')).toBe('event1')
  expect(mockMeetingPaneMounts).toEqual(['event1'])
  expect(container.textContent).not.toContain('That meeting was not found.')
}

test('picking a team with a meeting open keeps it, and its pane stays mounted as the rows land', async () => {
  mockHistory.shownHistory = historyAboutEveryKind()
  const {router} = await renderAt('/notifications/history?about=team&meeting=event1')
  expect(getMeetingPane()!.getAttribute('data-meeting-pane')).toBe('event1')
  await clickAndSettle(getPill('Team'))
  await clickAndSettle(getMenuItem('C Team'))
  expect(router.state.location.search).toEqual({
    about: 'team',
    teamId: 'team1',
    meeting: 'event1'
  })
  expectMeetingPaneKept()
  await changeHistory(loadedHistory([makeNotificationRow('n1')]), {teamIds: ['team1']})
  expect(router.state.location.search).toEqual({
    about: 'team',
    teamId: 'team1',
    meeting: 'event1'
  })
  expectMeetingPaneKept()
})

test('the X on a picked team keeps an open meeting and its pane', async () => {
  mockHistory.shownHistory = historyAboutEveryKind()
  const {router} = await renderAt('/notifications/history?about=team&teamId=team1&meeting=event1')
  const showAllTeams = container.querySelector<HTMLElement>('button[aria-label="Show all teams"]')!
  await clickAndSettle(showAllTeams)
  expect(router.state.location.search).toEqual({about: 'team', meeting: 'event1'})
  expectMeetingPaneKept()
})

test('Clear filters keeps an open meeting and its pane', async () => {
  mockHistory.shownHistory = historyAboutEveryKind()
  const {router} = await renderAt('/notifications/history?about=team&teamId=team1&meeting=event1')
  await clickAndSettle(getButtonNamed('Clear filters')!)
  expect(router.state.location.search).toEqual({meeting: 'event1'})
  expectMeetingPaneKept()
})

test('healing a picked Page the rows don’t know keeps an open meeting and its pane', async () => {
  mockHistory.shownHistory = historyAboutEveryKind()
  const {router} = await renderAt('/notifications/history?about=page&pageId=p404&meeting=event1')
  expect(router.state.location.search).toEqual({about: 'page', meeting: 'event1'})
  expectMeetingPaneKept()
})

test('picking a team with a notification open keeps its pane', async () => {
  mockHistory.shownHistory = historyAboutEveryKind()
  const {router} = await renderAt('/notifications/history?about=team&notification=teamNote')
  await clickAndSettle(getPill('Team'))
  await clickAndSettle(getMenuItem('Ops'))
  expect(router.state.location.search).toEqual({
    about: 'team',
    teamId: 'team2',
    notification: 'teamNote'
  })
  expect(getPane()!.getAttribute('data-pane')).toBe('teamNote')
})

test('J and K do nothing while a scoped load is pending with a meeting open', async () => {
  mockHistory.shownHistory = historyAboutEveryKind()
  const {router} = await renderAt('/notifications/history?about=team&teamId=team1&meeting=event1')
  await clickAndSettle(getPill('Team'))
  await clickAndSettle(getMenuItem('Ops'))
  expect(isListBusy()).toBe(true)
  await pressLetterKey('j')
  await pressLetterKey('k')
  expect(router.state.location.search).toEqual({
    about: 'team',
    teamId: 'team2',
    meeting: 'event1'
  })
  expectMeetingPaneKept()
})

test('J and K do nothing while a scoped load is pending, then move through the new rows', async () => {
  mockHistory.shownHistory = loadedHistory([makeMeetingRow('event1'), makeNotificationRow('n1')])
  const {router} = await renderAt('/notifications/history?about=team&teamId=team1')
  await moveUrlTo(router, {about: 'team', teamId: 'team2'})
  expect(isListBusy()).toBe(true)
  await pressLetterKey('j')
  await pressLetterKey('k')
  expect(router.state.location.search).toEqual({about: 'team', teamId: 'team2'})
  await changeHistory(loadedHistory([makeNotificationRow('n2')]), {teamIds: ['team2']})
  expect(isListBusy()).toBe(false)
  await pressLetterKey('j')
  expect(router.state.location.search).toEqual({
    about: 'team',
    teamId: 'team2',
    notification: 'n2'
  })
})

const fourMeetings = () =>
  loadedHistory(['event1', 'event2', 'event3', 'event4'].map(makeMeetingRow))
const withoutTheThirdMeeting = () =>
  loadedHistory(['event1', 'event2', 'event4'].map(makeMeetingRow))

test.each([
  {key: 'j', landsOn: 'event4'},
  {key: 'k', landsOn: 'event2'}
])(
  'with the open meeting gone from the list, $key selects the row beside where it was',
  async ({key, landsOn}) => {
    mockHistory.shownHistory = fourMeetings()
    const {router} = await renderAt('/notifications/history?meeting=event3')
    await changeHistory(withoutTheThirdMeeting())
    expect(getMeetingPane()!.getAttribute('data-meeting-pane')).toBe('event3')
    await pressLetterKey(key)
    expect(router.state.location.search).toEqual({meeting: landsOn})
  }
)

test('picking a team with a meeting open keeps it open, and J selects the first of the team’s rows', async () => {
  mockHistory.shownHistory = loadedHistory([
    makeScopedNotificationRow('opsNote', {kind: 'team', option: {id: 'team2', name: 'Ops'}}),
    makeMeetingRow('event1'),
    makeScopedNotificationRow('opsReply', {kind: 'team', option: {id: 'team2', name: 'Ops'}})
  ])
  const {router} = await renderAt('/notifications/history?about=team&meeting=event1')
  await clickAndSettle(getPill('Team'))
  await clickAndSettle(getMenuItem('C Team'))
  await changeHistory(
    loadedHistory([
      makeNotificationRow('n1'),
      makeNotificationRow('n2'),
      makeNotificationRow('n3')
    ]),
    {teamIds: ['team1']}
  )
  expectMeetingPaneKept()
  await pressLetterKey('j')
  expect(router.state.location.search).toEqual({about: 'team', teamId: 'team1', notification: 'n1'})
})

test('picking the Page kind with a meeting open keeps it open, and J selects the first Page row', async () => {
  const roadmap = {kind: 'page', option: {id: 'p1', name: 'Roadmap'}} as const
  mockHistory.shownHistory = loadedHistory([
    makeScopedNotificationRow('pageNote', roadmap),
    makeScopedNotificationRow('orgNote', {kind: 'organization', option: null}),
    makeMeetingRow('event1'),
    makeScopedNotificationRow('pageReply', roadmap),
    makeScopedNotificationRow('pageMention', roadmap)
  ])
  const {router} = await renderAt('/notifications/history?meeting=event1')
  await moveUrlTo(router, {about: 'page', meeting: 'event1'})
  expect(getShownRowIds()).toEqual(['pageNote', 'pageReply', 'pageMention'])
  expectMeetingPaneKept()
  await pressLetterKey('j')
  expect(router.state.location.search).toEqual({about: 'page', notification: 'pageNote'})
})

const goBackWithTheBackLink = () =>
  act(async () => {
    getPaneColumn().querySelector('a')!.click()
    await sleep(10)
  })

test('below the wide layout, Back after the open meeting left the list focuses the row that took its place', async () => {
  mockBreakpoint.isWide = false
  mockHistory.shownHistory = fourMeetings()
  const {router} = await renderAt('/notifications/history?meeting=event3')
  await changeHistory(withoutTheThirdMeeting())
  await goBackWithTheBackLink()
  expect(router.state.location.href).toBe('/notifications/history')
  expect(document.activeElement).toBe(getRow('event4'))
})

test('below the wide layout, Back after the only row left the list focuses the History tab', async () => {
  mockBreakpoint.isWide = false
  mockHistory.shownHistory = loadedHistory([makeMeetingRow('event1')])
  await renderAt('/notifications/history?meeting=event1')
  await changeHistory(loadedHistory([]))
  await goBackWithTheBackLink()
  expect(document.activeElement).toBe(document.getElementById(HISTORY_TAB_ID))
})

test('below the wide layout, Back from a meeting the list never had focuses the first row', async () => {
  mockBreakpoint.isWide = false
  mockHistory.shownHistory = withoutTheThirdMeeting()
  await renderAt('/notifications/history?meeting=event3')
  await goBackWithTheBackLink()
  expect(document.activeElement).toBe(getRow('event1'))
})

describe('Message Parabol at the foot of the list', () => {
  const getMessageParabol = () =>
    Array.from(container.querySelectorAll<HTMLAnchorElement>('a')).find(
      ({textContent}) => textContent === 'Message Parabol'
    )

  test('the page hands the column the start orgs its viewer has, so the foot shows', async () => {
    mockSupportStartOrgs.startOrgs = [{id: 'o1', name: 'Acme'}]
    Object.assign(happyWindow, {
      __ACTION__: {SUPPORT_EMAIL_ENABLED: true, SUPPORT_EMAIL_ADDRESS: 'support@parabol.co'}
    })
    await renderAt('/notifications/history')
    expect(getMessageParabol()).toBeDefined()
    expect(container.querySelector('a[href^="mailto:"]')).not.toBeNull()
    expect(getListColumn().contains(getMessageParabol()!)).toBe(true)
    expect(container.querySelector('[role=tabpanel]')!.textContent).toBe('History rows')
  })

  test('without a start org the list ends at its last row', async () => {
    await renderAt('/notifications/history')
    expect(getMessageParabol()).toBeUndefined()
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull()
  })

  test('Message Parabol opens the new conversation in Inbox, from History', async () => {
    mockSupportStartOrgs.startOrgs = [{id: 'o1', name: 'Acme'}]
    Object.assign(happyWindow, {
      __ACTION__: {SUPPORT_EMAIL_ENABLED: false, SUPPORT_EMAIL_ADDRESS: 'support@parabol.co'}
    })
    mockHistory.shownHistory = loadedHistory([makeMeetingRow('event1')])
    const {router} = await renderAt('/notifications/history?meeting=event1')
    await act(async () => {
      getMessageParabol()!.click()
      await sleep(10)
    })
    expect(router.state.location.pathname).toBe('/notifications')
    expect(router.state.location.searchStr).toBe('?supportThread=new')
  })
})
