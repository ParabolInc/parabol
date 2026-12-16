import '../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act, type RefObject} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import getAccessibleText, {collectText} from '../../../utils/__tests__/getAccessibleText'
import sleep from '../../../utils/sleep'
import NotificationsTabs, {
  HISTORY_PANEL_ID,
  HISTORY_TAB_ID,
  INBOX_PANEL_ID,
  INBOX_TAB_ID
} from '../NotificationsTabs'

let root: Root
let container: HTMLElement
let consoleError: jest.SpyInstance

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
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

const getVisibleText = (tab: HTMLElement) =>
  collectText(tab, (element) => element.classList.contains('sr-only'))

interface RenderOptions {
  selectedTab?: 'inbox' | 'history'
  unreadCount?: number
  selectedTabRef?: RefObject<HTMLAnchorElement | null>
  initialSearch?: string
}

const renderTabs = async ({
  selectedTab = 'inbox',
  unreadCount = 6,
  selectedTabRef,
  initialSearch = ''
}: RenderOptions = {}) => {
  const pagePath = selectedTab === 'inbox' ? '/notifications' : '/notifications/history'
  const makeTabsElement = (pageTab: 'inbox' | 'history') => (
    <NotificationsTabs
      selectedTab={pageTab}
      unreadCount={unreadCount}
      selectedTabRef={selectedTabRef}
    />
  )
  const router = createTestRouter({
    routes: {
      '/notifications': makeTabsElement('inbox'),
      '/notifications/history': makeTabsElement('history')
    },
    initialEntry: `${pagePath}${initialSearch}`
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  const tabs = Array.from(container.querySelectorAll<HTMLAnchorElement>('[role="tab"]'))
  const getTabLabelled = (label: string) => {
    const tab = tabs.find(({textContent}) => textContent?.startsWith(label))
    if (!tab) throw new Error(`no ${label} tab`)
    return tab
  }
  return {
    router,
    tablist: container.querySelector<HTMLElement>('[role="tablist"]')!,
    inboxTab: getTabLabelled('Inbox'),
    historyTab: getTabLabelled('History')
  }
}

test('the tabs are a tablist named Notifications', async () => {
  const {tablist} = await renderTabs()
  expect(tablist.getAttribute('aria-label')).toBe('Notifications')
})

test('both tabs are links to their pages', async () => {
  const {inboxTab, historyTab} = await renderTabs()
  expect(inboxTab.tagName).toBe('A')
  expect(historyTab.tagName).toBe('A')
  expect(inboxTab.getAttribute('href')).toBe('/notifications')
  expect(historyTab.getAttribute('href')).toBe('/notifications/history')
  expect(inboxTab.id).toBe(INBOX_TAB_ID)
  expect(historyTab.id).toBe(HISTORY_TAB_ID)
})

test('with Inbox selected, only Inbox is selected, in the tab order and controls a panel', async () => {
  const {inboxTab, historyTab} = await renderTabs({selectedTab: 'inbox'})
  expect(inboxTab.getAttribute('aria-selected')).toBe('true')
  expect(inboxTab.tabIndex).toBe(0)
  expect(inboxTab.getAttribute('aria-controls')).toBe(INBOX_PANEL_ID)
  expect(historyTab.getAttribute('aria-selected')).toBe('false')
  expect(historyTab.tabIndex).toBe(-1)
  expect(historyTab.hasAttribute('aria-controls')).toBe(false)
})

test('with History selected, only History is selected, in the tab order and controls a panel', async () => {
  const {inboxTab, historyTab} = await renderTabs({selectedTab: 'history'})
  expect(historyTab.getAttribute('aria-selected')).toBe('true')
  expect(historyTab.tabIndex).toBe(0)
  expect(historyTab.getAttribute('aria-controls')).toBe(HISTORY_PANEL_ID)
  expect(inboxTab.getAttribute('aria-selected')).toBe('false')
  expect(inboxTab.tabIndex).toBe(-1)
  expect(inboxTab.hasAttribute('aria-controls')).toBe(false)
})

test.each(['inbox', 'history'] as const)(
  'with %s selected, a tab says it is selected, never that it is the current page',
  async (selectedTab) => {
    const {inboxTab, historyTab} = await renderTabs({selectedTab})
    for (const tab of [inboxTab, historyTab]) {
      expect(tab.hasAttribute('aria-current')).toBe(false)
      expect(tab.classList.contains('active')).toBe(false)
    }
  }
)

test.each([
  {selectedTab: 'inbox', initialSearch: '?q=maya&about=team&teamId=t1'},
  {selectedTab: 'history', initialSearch: ''}
] as const)(
  'clicking the selected $selectedTab tab stays put, adding no history entry',
  async ({selectedTab, initialSearch}) => {
    const {router, inboxTab, historyTab} = await renderTabs({selectedTab, initialSearch})
    const selectedTabLink = selectedTab === 'inbox' ? inboxTab : historyTab
    const {href, state} = router.state.location
    const historyLength = router.history.length
    await act(async () => {
      selectedTabLink.click()
      await sleep(10)
    })
    expect(router.state.location.href).toBe(href)
    expect(router.state.location.state).toEqual(state)
    expect(router.history.length).toBe(historyLength)
  }
)

test('the tab that switches pages asks the next page to focus its tab', async () => {
  const {router, historyTab} = await renderTabs({selectedTab: 'inbox'})
  await act(async () => {
    historyTab.click()
    await sleep(10)
  })
  expect(router.state.location.state.notificationsTabFocus).toBe(true)
})

test('Inbox shows the unread count, and screen readers hear it as unread', async () => {
  const {inboxTab} = await renderTabs({unreadCount: 6})
  expect(getVisibleText(inboxTab)).toBe('Inbox · 6')
  expect(getAccessibleText(inboxTab)).toBe('Inbox 6 unread')
})

test('Inbox shows 99+ above 99, and screen readers hear the full count', async () => {
  const {inboxTab} = await renderTabs({unreadCount: 522})
  expect(getVisibleText(inboxTab)).toBe('Inbox · 99+')
  expect(getAccessibleText(inboxTab)).toBe('Inbox 522 unread')
})

test('with nothing unread the label is just Inbox', async () => {
  const {inboxTab} = await renderTabs({unreadCount: 0})
  expect(getVisibleText(inboxTab)).toBe('Inbox')
  expect(getAccessibleText(inboxTab)).toBe('Inbox')
  expect(inboxTab.querySelector('.sr-only')).toBeNull()
})

test('History never shows a count, whichever tab is selected', async () => {
  const {historyTab} = await renderTabs({selectedTab: 'inbox', unreadCount: 6})
  expect(historyTab.textContent).toBe('History')
  await act(async () => root.unmount())
  root = createRoot(container)
  const {historyTab: selectedHistoryTab, inboxTab} = await renderTabs({
    selectedTab: 'history',
    unreadCount: 6
  })
  expect(selectedHistoryTab.textContent).toBe('History')
  expect(getVisibleText(inboxTab)).toBe('Inbox · 6')
})

test('ArrowRight and ArrowLeft move focus between the tabs', async () => {
  const {inboxTab, historyTab} = await renderTabs()
  act(() => inboxTab.focus())
  act(() => {
    inboxTab.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowRight', bubbles: true}))
  })
  expect(document.activeElement).toBe(historyTab)
  act(() => {
    historyTab.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowLeft', bubbles: true}))
  })
  expect(document.activeElement).toBe(inboxTab)
})

test('Space on a focused tab opens it without scrolling the page', async () => {
  const {router, historyTab} = await renderTabs({selectedTab: 'inbox'})
  act(() => historyTab.focus())
  const spaceKeyDown = new KeyboardEvent('keydown', {key: ' ', bubbles: true, cancelable: true})
  await act(async () => {
    historyTab.dispatchEvent(spaceKeyDown)
    await sleep(10)
  })
  expect(spaceKeyDown.defaultPrevented).toBe(true)
  expect(router.state.location.pathname).toBe('/notifications/history')
  expect(router.state.location.state.notificationsTabFocus).toBe(true)
})

test('Space on the selected tab stays put, adding no history entry', async () => {
  const {router, inboxTab} = await renderTabs({selectedTab: 'inbox'})
  act(() => inboxTab.focus())
  const {href} = router.state.location
  const historyLength = router.history.length
  const spaceKeyDown = new KeyboardEvent('keydown', {key: ' ', bubbles: true, cancelable: true})
  await act(async () => {
    inboxTab.dispatchEvent(spaceKeyDown)
    await sleep(10)
  })
  expect(spaceKeyDown.defaultPrevented).toBe(true)
  expect(router.state.location.href).toBe(href)
  expect(router.history.length).toBe(historyLength)
})

test("History's link carries the Inbox's filters and drops its search and selection", async () => {
  const {router, historyTab} = await renderTabs({
    initialSearch: '?q=maya&notification=n1&about=team&teamId=t1'
  })
  expect(historyTab.getAttribute('href')).toBe('/notifications/history?about=team&teamId=t1')
  await act(async () => {
    historyTab.click()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe('/notifications/history')
  expect(router.state.location.search).toEqual({about: 'team', teamId: 't1'})
})

test("Inbox's link carries History's filters and drops its selection", async () => {
  const {router, inboxTab} = await renderTabs({
    selectedTab: 'history',
    initialSearch: '?meeting=e1&about=page&pageId=p1'
  })
  expect(inboxTab.getAttribute('href')).toBe('/notifications?about=page&pageId=p1')
  await act(async () => {
    inboxTab.click()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe('/notifications')
  expect(router.state.location.search).toEqual({about: 'page', pageId: 'p1'})
})

test("with no filters, History's link carries nothing", async () => {
  const {historyTab} = await renderTabs({initialSearch: '?q=maya&notification=n1'})
  expect(historyTab.getAttribute('href')).toBe('/notifications/history')
})

test("with no filters, Inbox's link carries nothing", async () => {
  const {inboxTab} = await renderTabs({selectedTab: 'history', initialSearch: '?meeting=e1'})
  expect(inboxTab.getAttribute('href')).toBe('/notifications')
})

test('both tabs show a focus outline inside the tab, so the page edge does not clip it', async () => {
  const {inboxTab, historyTab} = await renderTabs()
  for (const tab of [inboxTab, historyTab]) {
    expect(tab.className).toContain('focus-visible:outline-accent-strong')
    expect(tab.className).toContain('focus-visible:-outline-offset-2')
    expect(tab.className).not.toContain('focus-visible:outline-offset-2')
  }
})

test('the selected tab takes the ref it is given', async () => {
  const selectedTabRef: RefObject<HTMLAnchorElement | null> = {current: null}
  const {historyTab} = await renderTabs({selectedTab: 'history', selectedTabRef})
  expect(selectedTabRef.current).toBe(historyTab)
})

test('the tablist leaves the row border and padding to the header around it', async () => {
  const {tablist} = await renderTabs()
  expect(tablist.className).toBe('flex')
  expect(tablist.className).not.toContain('border-b')
})
