import '../../../tiptap/extensions/__tests__/installHappyDom'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import {act, createRef} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {NotificationListRow_notification$key} from '../../../__generated__/NotificationListRow_notification.graphql'
import type {NotificationStatusEnum} from '../../../__generated__/useInboxNotifications_viewer.graphql'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import NotificationsListHeader from '../NotificationsListHeader'
import type {InboxView} from '../useInbox'
import type {InboxNotification} from '../useInboxNotifications'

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
  container.remove()
})

const makeNotification = (id: string, status: NotificationStatusEnum): InboxNotification => ({
  id,
  status,
  searchText: '',
  notificationRef: {id} as unknown as NotificationListRow_notification$key
})

const makeInbox = (
  unreadNotificationCount: number,
  displayedNotifications: readonly InboxNotification[] = [],
  isFiltered = false
): InboxView => ({
  unreadNotificationCount,
  filters: {query: isFiltered ? 'maya' : ''},
  isFiltered,
  refineInbox: jest.fn(),
  clearInboxFilters: jest.fn(),
  sections: {unread: displayedNotifications, read: []},
  displayedNotifications,
  hasUnread: unreadNotificationCount > 0,
  leftTeamNotificationIds: new Set(),
  hasMoreThanCap: false,
  newestLoadedCreatedAt: '2026-12-03T10:00:00.000Z',
  releaseHeldUnreadIds
})

const renderHeader = async (inbox: InboxView, isFilterPanelOpen = false) => {
  const render = (nextInbox: InboxView) =>
    act(async () =>
      root.render(
        <RadixTooltip.Provider>
          <NotificationsListHeader
            inbox={nextInbox}
            isFilterPanelOpen={isFilterPanelOpen}
            filterPanelId='inbox-filter-panel'
            filterToggleRef={filterToggleRef}
            onToggleFilterPanel={onToggleFilterPanel}
          />
        </RadixTooltip.Provider>
      )
    )
  await render(inbox)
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
  const rowsOnClick = [makeNotification('n1', 'UNREAD'), makeNotification('n2', 'READ')]
  const {render} = await renderHeader(makeInbox(1, rowsOnClick))
  await act(async () => getMarkAllReadButton()!.click())
  const [{onCompleted}] = mockExecute.mock.calls[0]!
  await render(makeInbox(1, [...rowsOnClick, makeNotification('n3', 'UNREAD')]))
  expect(releaseHeldUnreadIds).not.toHaveBeenCalled()
  onCompleted({}, null)
  expect(releaseHeldUnreadIds).toHaveBeenCalledTimes(1)
  expect(releaseHeldUnreadIds).toHaveBeenCalledWith(['n1', 'n2'])
})

test('releases nothing when the marks fail', async () => {
  await renderHeader(makeInbox(1, [makeNotification('n1', 'UNREAD')]))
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
  await renderHeader(makeInbox(3, [makeNotification('n1', 'READ')], true))
  expect(getMarkAllReadButton()).toBeUndefined()
  expect(getFilterToggle()).not.toBeNull()
})

test('shows Mark all read while filtered and one shown row is unread', async () => {
  await renderHeader(
    makeInbox(1, [makeNotification('n1', 'READ'), makeNotification('n2', 'UNREAD')], true)
  )
  expect(getMarkAllReadButton()).toBeDefined()
})

test('while filtered, Mark all read marks the shown unread rows and releases the shown rows', async () => {
  const shownRows = [makeNotification('n2', 'UNREAD'), makeNotification('n1', 'READ')]
  await renderHeader(makeInbox(5, shownRows, true))
  await act(async () => getMarkAllReadButton()!.click())
  const [{variables, onCompleted}] = mockExecute.mock.calls[0]!
  expect(variables).toEqual({notificationIds: ['n2'], status: 'READ'})
  onCompleted({}, null)
  expect(releaseHeldUnreadIds).toHaveBeenCalledWith(['n2', 'n1'])
})

test('while filtered, Mark all read releases no shown row it left unread', async () => {
  const shownRows = Array.from({length: 501}, (_, index) => makeNotification(`n${index}`, 'UNREAD'))
  await renderHeader(makeInbox(501, shownRows, true))
  await act(async () => getMarkAllReadButton()!.click())
  const [{onCompleted}] = mockExecute.mock.calls[0]!
  onCompleted({}, null)
  expect(releaseHeldUnreadIds).toHaveBeenCalledWith(shownRows.slice(0, 500).map(({id}) => id))
})

test('a search that hides every unread row moves no focus', async () => {
  const {render} = await renderHeader(makeInbox(1, [makeNotification('n1', 'UNREAD')]))
  expect(getMarkAllReadButton()).toBeDefined()
  await render(makeInbox(1, [], true))
  expect(getMarkAllReadButton()).toBeUndefined()
  expect(document.activeElement).toBe(document.body)
})
