import '../../../tiptap/extensions/__tests__/installHappyDom'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {NotificationListRow_notification$key} from '../../../__generated__/NotificationListRow_notification.graphql'
import type {NotificationStatusEnum} from '../../../__generated__/useInboxNotifications_viewer.graphql'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../utils/sleep'
import NotificationsInboxColumn from '../NotificationsInboxColumn'
import type {InboxView} from '../useInbox'
import type {InboxNotification} from '../useInboxNotifications'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({authObj: {sub: 'user1', rol: null}})
}))
jest.mock('../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))
jest.mock('../../../hooks/useRefreshInterval', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../NotificationListRow', () => ({
  __esModule: true,
  default: ({notification}: {notification: {id: string}}) => <div data-row={notification.id} />
}))

const clearInboxFilters = jest.fn()

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  clearInboxFilters.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

const makeNotification = (id: string, status: NotificationStatusEnum): InboxNotification => ({
  id,
  status,
  searchText: '',
  notificationRef: {id} as unknown as NotificationListRow_notification$key
})

const makeInbox = (query: string, unread: readonly InboxNotification[]): InboxView => ({
  unreadNotificationCount: 1,
  filters: {query},
  isFiltered: query !== '',
  refineInbox: jest.fn(),
  clearInboxFilters,
  sections: {unread, read: []},
  displayedNotifications: unread,
  hasUnread: true,
  leftTeamNotificationIds: new Set(),
  hasMoreThanCap: false,
  newestLoadedCreatedAt: '2026-12-03T10:00:00.000Z',
  releaseHeldUnreadIds: jest.fn()
})

const renderColumn = async (query: string, unread = [makeNotification('n2', 'UNREAD')]) => {
  const router = createTestRouter({
    routes: {
      '/notifications': (
        <NotificationsInboxColumn
          inbox={makeInbox(query, unread)}
          selectedId={null}
          isWide={false}
        />
      )
    },
    initialEntry: query ? `/notifications?q=${query}` : '/notifications'
  })
  await act(async () => {
    root.render(
      <RadixTooltip.Provider>
        <RouterProvider router={router} />
      </RadixTooltip.Provider>
    )
    await sleep(10)
  })
}

const getFilterToggle = () =>
  container.querySelector<HTMLButtonElement>('button[aria-label="Search and filter Inbox"]')!
const getSearchBox = () => container.querySelector<HTMLInputElement>('input[type=search]')
const getDot = () => getFilterToggle().querySelector('span[aria-hidden]')
const getFilteredByLine = () =>
  Array.from(container.querySelectorAll('div')).find(({firstChild, textContent}) =>
    firstChild?.nodeName === 'svg' ? textContent?.startsWith('Filtered by') : false
  )
const getButtonByText = (text: string) =>
  Array.from(container.querySelectorAll('button')).find(({textContent}) => textContent === text)!
const toggleFilterPanel = async () => {
  await act(async () => {
    getFilterToggle().click()
    await sleep(10)
  })
}

test('opening the panel moves focus into the search box', async () => {
  await renderColumn('')
  expect(getSearchBox()).toBeNull()
  await toggleFilterPanel()
  const searchBox = getSearchBox()!
  expect(document.activeElement).toBe(searchBox)
  expect(searchBox.getAttribute('aria-label')).toBe('Search Inbox')
  const panel = searchBox.parentElement!
  expect(panel.className).toBe('border-hairline border-b px-4 py-3')
  expect(getFilterToggle().getAttribute('aria-controls')).toBe(panel.id)
  expect(getFilterToggle().getAttribute('aria-expanded')).toBe('true')
  const tabPanel = container.querySelector('[role=tabpanel]')!
  expect(panel.compareDocumentPosition(tabPanel)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  await toggleFilterPanel()
  expect(getSearchBox()).toBeNull()
  expect(getFilterToggle().getAttribute('aria-expanded')).toBe('false')
})

test('the search box shows the search in the URL', async () => {
  await renderColumn('Ana')
  await toggleFilterPanel()
  expect(getSearchBox()!.value).toBe('Ana')
})

test('closing the panel with a search on shows the dot and the Filtered-by line', async () => {
  await renderColumn('Ana')
  await toggleFilterPanel()
  expect(getDot()).toBeNull()
  expect(getFilteredByLine()).toBeUndefined()
  await toggleFilterPanel()
  expect(getDot()).not.toBeNull()
  const filteredByLine = getFilteredByLine()!
  expect(filteredByLine.textContent).toBe('Filtered by “Ana”Clear')
  const tabPanel = container.querySelector('[role=tabpanel]')!
  expect(filteredByLine.compareDocumentPosition(tabPanel)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
})

test('no Filtered-by line while nothing is filtered', async () => {
  await renderColumn('')
  expect(getFilteredByLine()).toBeUndefined()
  expect(getDot()).toBeNull()
  await toggleFilterPanel()
  expect(getFilteredByLine()).toBeUndefined()
  await toggleFilterPanel()
  expect(getFilteredByLine()).toBeUndefined()
})

test('no Filtered-by line or dot while the panel is open with a search on', async () => {
  await renderColumn('Ana')
  expect(getFilteredByLine()).not.toBeUndefined()
  await toggleFilterPanel()
  expect(getSearchBox()!.value).toBe('Ana')
  expect(getFilteredByLine()).toBeUndefined()
  expect(getDot()).toBeNull()
})

test('Clear in the Filtered-by line clears the filters and hands focus to the toggle', async () => {
  await renderColumn('Ana')
  const clearButton = getButtonByText('Clear')
  act(() => clearButton.focus())
  await act(async () => clearButton.click())
  expect(clearInboxFilters).toHaveBeenCalledTimes(1)
  expect(document.activeElement).toBe(getFilterToggle())
})

test('Clear search and filters hands focus to the search box while the panel is open', async () => {
  await renderColumn('zz', [])
  await toggleFilterPanel()
  const clearButton = getButtonByText('Clear search and filters')
  act(() => clearButton.focus())
  await act(async () => clearButton.click())
  expect(clearInboxFilters).toHaveBeenCalledTimes(1)
  expect(document.activeElement).toBe(getSearchBox())
})

test('Clear search and filters hands focus to the toggle while the panel is closed', async () => {
  await renderColumn('zz', [])
  await act(async () => getButtonByText('Clear search and filters').click())
  expect(clearInboxFilters).toHaveBeenCalledTimes(1)
  expect(document.activeElement).toBe(getFilterToggle())
})

test('tells the list what the search is', async () => {
  await renderColumn('Ana', [makeNotification('n2', 'UNREAD')])
  expect(container.querySelector('[role=status]')!.textContent).toBe('1 result for “Ana”')
})
