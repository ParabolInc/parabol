import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {HistoryPage_viewer$key} from '../../../../__generated__/HistoryPage_viewer.graphql'
import type {useHistoryRows_query$key} from '../../../../__generated__/useHistoryRows_query.graphql'
import useDocumentTitle from '../../../../hooks/useDocumentTitle'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import NotificationsTabs, {HISTORY_TAB_ID} from '../../NotificationsTabs'
import HistoryPage from '../HistoryPage'

const mockBreakpoint = {isWide: true}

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
jest.mock('../useHistoryRows', () => ({
  __esModule: true,
  default: () => ({
    rows: [],
    timelineEventRefsById: new Map(),
    leftTeamNotificationIds: new Set(),
    hasNext: false,
    isLoadingNext: false,
    loadNext: () => {}
  })
}))
jest.mock('../HistoryList', () => ({
  __esModule: true,
  default: () => jest.requireActual('react').createElement('p', null, 'History rows')
}))

const viewerRef = {unreadNotificationCount: 3} as unknown as HistoryPage_viewer$key
const queryRef = {} as unknown as useHistoryRows_query$key

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockBreakpoint.isWide = true
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

const renderAt = async (initialEntry: string) => {
  const router = createTestRouter({
    routes: {
      '/notifications': <NotificationsTabs selectedTab='inbox' unreadCount={3} />,
      '/notifications/history': <HistoryPage queryRef={queryRef} viewerRef={viewerRef} />
    },
    initialEntry
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return {router}
}

const getTab = (label: string) =>
  Array.from(container.querySelectorAll<HTMLAnchorElement>('[role=tab]')).find(({textContent}) =>
    textContent?.startsWith(label)
  )!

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
  expect(container.textContent).toContain('Pick anything on the left to see it here.')
})

test('below the wide layout there is no prompt', async () => {
  mockBreakpoint.isWide = false
  await renderAt('/notifications/history')
  expect(container.textContent).not.toContain('Pick anything')
})

test('names the page History in the browser tab', async () => {
  await renderAt('/notifications/history')
  expect(useDocumentTitle).toHaveBeenCalledWith('History | Parabol', 'History')
})
