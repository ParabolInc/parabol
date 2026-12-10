import '../../../tiptap/extensions/__tests__/installHappyDom'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {SupportStartOrg} from '../../../hooks/useSupportStartOrgs'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../utils/sleep'
import NotificationsInboxColumn from '../NotificationsInboxColumn'
import type {InboxView} from '../useInbox'
import type {InboxNotification} from '../useInboxNotifications'
import makeInboxNotification from './makeInboxNotification'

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
const refineInbox = jest.fn()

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
  refineInbox.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
  Reflect.deleteProperty(happyWindow, '__ACTION__')
})

const makeInbox = (
  query: string,
  unread: readonly InboxNotification[],
  inboxOverrides: Partial<InboxView>
): InboxView => ({
  unreadNotificationCount: 1,
  filters: {query, scope: {kind: 'all'}},
  isFiltered: query !== '',
  filteredByLabel: query ? `Filtered by “${query}”` : '',
  scopeOptionsByKind: {organization: [], team: [], page: []},
  refineInbox,
  clearInboxFilters,
  sections: {pinned: [], whatsNew: [], unread, read: [], readWhatsNew: []},
  displayedNotifications: unread,
  rowIds: unread.map(({id}) => id),
  rowKindById: new Map(),
  unreadWhatsNewEntryCount: 0,
  unreadSupportMessageCount: 0,
  hasUnread: true,
  leftTeamNotificationIds: new Set(),
  hasMoreThanCap: false,
  newestLoadedCreatedAt: '2026-12-03T10:00:00.000Z',
  releaseHeldUnreadIds: jest.fn(),
  selectedRowId: null,
  selectedBurst: null,
  ...inboxOverrides
})

const renderColumn = async (
  query: string,
  unread = [makeInboxNotification('n2', 'UNREAD')],
  inboxOverrides: Partial<InboxView> = {},
  startOrgs: readonly SupportStartOrg[] = []
) => {
  const router = createTestRouter({
    routes: {
      '/notifications': (
        <NotificationsInboxColumn
          inbox={makeInbox(query, unread, inboxOverrides)}
          selectedId={null}
          isWide={false}
          startOrgs={startOrgs}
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
  return router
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
  await renderColumn('Ana', [makeInboxNotification('n2', 'UNREAD')])
  expect(container.querySelector('[role=status]')!.textContent).toBe('1 result for “Ana”')
})

test('hands the panel the inbox’s scope, options and writer, and shows its Filtered-by label', async () => {
  await renderColumn('', [makeInboxNotification('n2', 'UNREAD')], {
    filters: {query: '', scope: {kind: 'team', id: 't3'}},
    isFiltered: true,
    filteredByLabel: 'Filtered by Team: C Team',
    scopeOptionsByKind: {organization: [], team: [{id: 't3', name: 'C Team'}], page: []}
  })
  expect(getFilteredByLine()!.textContent).toBe('Filtered by Team: C TeamClear')
  await toggleFilterPanel()
  const teamPill = getButtonByText('Team')
  expect(teamPill.getAttribute('aria-pressed')).toBe('true')
  const pickerTrigger = container.querySelector('button[aria-haspopup="menu"]')!
  expect(pickerTrigger.textContent).toBe('Team: C Team')
  await act(async () => getButtonByText('All').click())
  expect(refineInbox).toHaveBeenCalledTimes(1)
  expect(refineInbox).toHaveBeenCalledWith({scope: {kind: 'all'}})
})

const acme: SupportStartOrg = {id: 'org-acme', name: 'Acme'}

const renderColumnWithFoot = (isMailOn: boolean, startOrgs = [acme]) => {
  Object.assign(happyWindow, {
    __ACTION__: {SUPPORT_EMAIL_ENABLED: isMailOn, SUPPORT_EMAIL_ADDRESS: 'support@parabol.co'}
  })
  return renderColumn('', [makeInboxNotification('n2', 'UNREAD')], {}, startOrgs)
}

const getMessageParabol = () =>
  Array.from(container.querySelectorAll('a')).find(
    ({textContent}) => textContent === 'Message Parabol'
  )!

test('with a start org the foot sits under the list, outside its scrolling panel', async () => {
  await renderColumnWithFoot(true)
  const tabPanel = container.querySelector('[role=tabpanel]')!
  const messageParabol = getMessageParabol()
  expect(tabPanel.contains(messageParabol)).toBe(false)
  expect(tabPanel.compareDocumentPosition(messageParabol)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  expect(tabPanel.nextElementSibling).toBe(messageParabol.parentElement)
  expect(container.querySelector('a[href^="mailto:"]')).not.toBeNull()
})

test('without a start org there is no foot, whatever mail says', async () => {
  await renderColumnWithFoot(true, [])
  expect(getMessageParabol()).toBeUndefined()
  expect(container.querySelector('a[href^="mailto:"]')).toBeNull()
  expect(container.querySelector('[role=tabpanel]')!.nextElementSibling).toBeNull()
})

test('Message Parabol opens the new conversation in Inbox, from Inbox', async () => {
  const router = await renderColumnWithFoot(false)
  expect(container.querySelector('a[href^="mailto:"]')).toBeNull()
  await act(async () => {
    getMessageParabol().click()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe('/notifications')
  expect(router.state.location.searchStr).toBe('?supportThread=new')
})
