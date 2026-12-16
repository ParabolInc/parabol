import '../../../tiptap/extensions/__tests__/installHappyDom'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import {RouterProvider} from '@tanstack/react-router'
import {act, createRef, useState} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../utils/sleep'
import NotificationsListHeader from '../NotificationsListHeader'
import type {InboxView} from '../useInbox'
import type {InboxNotification} from '../useInboxNotifications'
import makeInboxNotification from './makeInboxNotification'

const mockAtmosphere: {authObj: {sub: string; rol: 'impersonate' | null}} = {
  authObj: {sub: 'user1', rol: null}
}
const mockExecute = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => mockAtmosphere
}))
jest.mock('../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [mockExecute, false]
}))

const releaseHeldUnreadIds = jest.fn()
const onToggleFilterPanel = jest.fn()
const filterToggleRef = createRef<HTMLButtonElement>()

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockAtmosphere.authObj.rol = null
  mockExecute.mockClear()
  releaseHeldUnreadIds.mockClear()
  onToggleFilterPanel.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

const makeInbox = (
  unreadNotificationCount: number,
  displayedNotifications: readonly InboxNotification[] = [],
  isFiltered = false
): InboxView => ({
  unreadNotificationCount,
  filters: {query: isFiltered ? 'maya' : '', scope: {kind: 'all'}},
  isFiltered,
  filteredByLabel: isFiltered ? 'Filtered by “maya”' : '',
  scopeOptionsByKind: {organization: [], team: [], page: []},
  refineInbox: jest.fn(),
  clearInboxFilters: jest.fn(),
  sections: {pinned: [], whatsNew: [], unread: displayedNotifications, read: [], readWhatsNew: []},
  displayedNotifications,
  rowIds: displayedNotifications.map(({id}) => id),
  rowKindById: new Map(),
  unreadWhatsNewEntryCount: 0,
  unreadSupportMessageCount: 0,
  hasUnread: unreadNotificationCount > 0,
  leftTeamNotificationIds: new Set(),
  hasMoreThanCap: false,
  newestLoadedCreatedAt: '2026-12-03T10:00:00.000Z',
  releaseHeldUnreadIds,
  selectedRowId: null,
  selectedBurst: null
})

interface HarnessProps {
  initialInbox: InboxView
  isFilterPanelOpen: boolean
}

let showInbox: (inbox: InboxView) => void = () => {}

const HeaderHarness = ({initialInbox, isFilterPanelOpen}: HarnessProps) => {
  const [inbox, setInbox] = useState(initialInbox)
  showInbox = setInbox
  return (
    <NotificationsListHeader
      inbox={inbox}
      isFilterPanelOpen={isFilterPanelOpen}
      filterPanelId='inbox-filter-panel'
      filterToggleRef={filterToggleRef}
      onToggleFilterPanel={onToggleFilterPanel}
    />
  )
}

const renderHeader = async (inbox: InboxView, isFilterPanelOpen = false) => {
  const router = createTestRouter({
    routes: {
      '/notifications': <HeaderHarness initialInbox={inbox} isFilterPanelOpen={isFilterPanelOpen} />
    },
    initialEntry: '/notifications'
  })
  await act(async () => {
    root.render(
      <RadixTooltip.Provider>
        <RouterProvider router={router} />
      </RadixTooltip.Provider>
    )
    await sleep(10)
  })
  const render = (nextInbox: InboxView) => act(async () => showInbox(nextInbox))
  return {render}
}

const getFilterToggle = () =>
  container.querySelector<HTMLButtonElement>('button[aria-label="Search and filter Inbox"]')

const getMarkAllReadButton = () =>
  Array.from(container.querySelectorAll('button')).find(
    ({textContent}) => textContent === 'Mark all read'
  )

test('shows Mark all read while something is unread, after the tabs', async () => {
  await renderHeader(makeInbox(3))
  const button = getMarkAllReadButton()!
  expect(button).toBeDefined()
  const tablist = container.querySelector('[role=tablist]')!
  expect(tablist.compareDocumentPosition(button)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  expect(tablist.contains(button)).toBe(false)
})

test('hides Mark all read when nothing is unread', async () => {
  await renderHeader(makeInbox(0))
  expect(getMarkAllReadButton()).toBeUndefined()
  expect(container.querySelector('[role=tab]')).not.toBeNull()
})

test('hides Mark all read in an impersonation session', async () => {
  mockAtmosphere.authObj.rol = 'impersonate'
  await renderHeader(makeInbox(3))
  expect(getMarkAllReadButton()).toBeUndefined()
})

test('puts the tabs and the actions in one bordered row', async () => {
  await renderHeader(makeInbox(3))
  const row = container.firstElementChild!
  expect(row.className).toBe('flex items-center justify-between border-hairline border-b px-1')
  expect(row.querySelector('[role=tablist]')!.parentElement).toBe(row)
  expect(getMarkAllReadButton()!.parentElement!.className).toBe('flex items-center gap-1 pr-1')
})

test('marks everything before just after the newest loaded notification', async () => {
  await renderHeader(makeInbox(3))
  await act(async () => getMarkAllReadButton()!.click())
  expect(mockExecute).toHaveBeenCalledWith({
    variables: {before: '2026-12-03T10:00:00.001Z', status: 'READ'},
    onCompleted: expect.any(Function)
  })
})

test('releases the rows on screen when Mark all read was clicked, once the marks land', async () => {
  const rowsOnClick = [makeInboxNotification('n1', 'UNREAD'), makeInboxNotification('n2', 'READ')]
  const {render} = await renderHeader(makeInbox(1, rowsOnClick))
  await act(async () => getMarkAllReadButton()!.click())
  const [{onCompleted}] = mockExecute.mock.calls[0]!
  await render(makeInbox(1, [...rowsOnClick, makeInboxNotification('n3', 'UNREAD')]))
  expect(releaseHeldUnreadIds).not.toHaveBeenCalled()
  onCompleted({}, null)
  expect(releaseHeldUnreadIds).toHaveBeenCalledTimes(1)
  expect(releaseHeldUnreadIds).toHaveBeenCalledWith(['n1', 'n2'])
})

test('releases nothing when the marks fail', async () => {
  await renderHeader(makeInbox(1, [makeInboxNotification('n1', 'UNREAD')]))
  await act(async () => getMarkAllReadButton()!.click())
  const [{onCompleted}] = mockExecute.mock.calls[0]!
  onCompleted({}, [{message: 'nope'}])
  expect(releaseHeldUnreadIds).not.toHaveBeenCalled()
})

test('hands focus to the Inbox tab when Mark all read goes away after use', async () => {
  const {render} = await renderHeader(makeInbox(3))
  act(() => getMarkAllReadButton()!.focus())
  await act(async () => getMarkAllReadButton()!.click())
  expect(document.activeElement).toBe(getMarkAllReadButton())
  await render(makeInbox(0))
  expect(getMarkAllReadButton()).toBeUndefined()
  expect(document.activeElement).toBe(container.querySelector('[role=tab]'))
  expect(document.activeElement?.textContent).toBe('Inbox')
})

test('leaves focus alone when the last unread row is read some other way', async () => {
  const {render} = await renderHeader(makeInbox(1))
  expect(document.activeElement).toBe(document.body)
  await render(makeInbox(0))
  expect(getMarkAllReadButton()).toBeUndefined()
  expect(document.activeElement).toBe(document.body)
})

test('hands focus to the Inbox tab once per use of Mark all read', async () => {
  const {render} = await renderHeader(makeInbox(3))
  await act(async () => getMarkAllReadButton()!.click())
  await render(makeInbox(0))
  const inboxTab = container.querySelector<HTMLElement>('[role=tab]')!
  expect(document.activeElement).toBe(inboxTab)
  act(() => inboxTab.blur())
  await render(makeInbox(1))
  await render(makeInbox(0))
  expect(document.activeElement).toBe(document.body)
})

test('puts the search and filter toggle before Mark all read', async () => {
  await renderHeader(makeInbox(3))
  const filterToggle = getFilterToggle()!
  const markAllReadButton = getMarkAllReadButton()!
  expect(filterToggle.parentElement).toBe(markAllReadButton.parentElement)
  expect(filterToggle.nextElementSibling).toBe(markAllReadButton)
  expect(filterToggleRef.current).toBe(filterToggle)
})

test('the toggle says whether the panel is open, and asks the column to open it', async () => {
  await renderHeader(makeInbox(0), true)
  const filterToggle = getFilterToggle()!
  expect(filterToggle.getAttribute('aria-expanded')).toBe('true')
  expect(filterToggle.getAttribute('aria-controls')).toBe('inbox-filter-panel')
  await act(async () => filterToggle.click())
  expect(onToggleFilterPanel).toHaveBeenCalledTimes(1)
})

test('hides Mark all read while filtered and no shown row is unread', async () => {
  await renderHeader(makeInbox(3, [makeInboxNotification('n1', 'READ')], true))
  expect(getMarkAllReadButton()).toBeUndefined()
  expect(getFilterToggle()).not.toBeNull()
})

test('shows Mark all read while filtered and one shown row is unread', async () => {
  await renderHeader(
    makeInbox(1, [makeInboxNotification('n1', 'READ'), makeInboxNotification('n2', 'UNREAD')], true)
  )
  expect(getMarkAllReadButton()).toBeDefined()
})

test('while filtered, Mark all read marks the shown unread rows and releases the shown rows', async () => {
  const shownRows = [makeInboxNotification('n2', 'UNREAD'), makeInboxNotification('n1', 'READ')]
  await renderHeader(makeInbox(5, shownRows, true))
  await act(async () => getMarkAllReadButton()!.click())
  const [{variables, onCompleted}] = mockExecute.mock.calls[0]!
  expect(variables).toEqual({notificationIds: ['n2'], status: 'READ'})
  onCompleted({}, null)
  expect(releaseHeldUnreadIds).toHaveBeenCalledWith(['n2', 'n1'])
})

test('while filtered, Mark all read releases no shown row it left unread', async () => {
  const shownRows = Array.from({length: 501}, (_, index) =>
    makeInboxNotification(`n${index}`, 'UNREAD')
  )
  await renderHeader(makeInbox(501, shownRows, true))
  await act(async () => getMarkAllReadButton()!.click())
  const [{onCompleted}] = mockExecute.mock.calls[0]!
  onCompleted({}, null)
  expect(releaseHeldUnreadIds).toHaveBeenCalledWith(shownRows.slice(0, 500).map(({id}) => id))
})

test('a search that hides every unread row moves no focus', async () => {
  const {render} = await renderHeader(makeInbox(1, [makeInboxNotification('n1', 'UNREAD')]))
  expect(getMarkAllReadButton()).toBeDefined()
  await render(makeInbox(1, [], true))
  expect(getMarkAllReadButton()).toBeUndefined()
  expect(document.activeElement).toBe(document.body)
})

test('Mark all read hides when only What’s new entries are unread', async () => {
  await renderHeader({...makeInbox(2), unreadWhatsNewEntryCount: 2})
  expect(getMarkAllReadButton()).toBeUndefined()
})

test('shows when a notification is unread beside an entry', async () => {
  await renderHeader({...makeInbox(2), unreadWhatsNewEntryCount: 1})
  expect(getMarkAllReadButton()).toBeDefined()
})

test('Mark all read hides when only conversations and entries are unread', async () => {
  await renderHeader({...makeInbox(5), unreadWhatsNewEntryCount: 1, unreadSupportMessageCount: 4})
  expect(getMarkAllReadButton()).toBeUndefined()
})

test('Mark all read shows when a notification is unread beside a conversation', async () => {
  await renderHeader({...makeInbox(3), unreadSupportMessageCount: 2})
  expect(getMarkAllReadButton()).toBeDefined()
})

test('Mark all read shows while a loaded notification is unread, though the counts say otherwise', async () => {
  await renderHeader({
    ...makeInbox(2, [makeInboxNotification('n1', 'UNREAD')]),
    unreadSupportMessageCount: 2
  })
  expect(getMarkAllReadButton()).toBeDefined()
})
