import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act, type ComponentProps} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {SupportStartOrg} from '../../../../hooks/useSupportStartOrgs'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import makeInboxNotification from '../../__tests__/makeInboxNotification'
import type {ScopeFilterValue} from '../../scope/ScopeFilterValue'
import HistoryColumn from '../HistoryColumn'
import type {HistoryRow} from '../HistoryRow'

jest.mock('../HistoryFilterBar', () => ({__esModule: true, default: () => null}))
jest.mock('../../NotificationsTabs', () => ({
  ...jest.requireActual('../../NotificationsTabs'),
  __esModule: true,
  default: () => null
}))
jest.mock('../../NotificationListRow', () => ({
  __esModule: true,
  default: ({notification}: {notification: {id: string}}) =>
    jest.requireActual('react').createElement('a', {'data-row': notification.id})
}))

class FakeIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const makeRow = (id: string): HistoryRow => ({
  ...makeInboxNotification(id, 'READ', {createdAt: '2026-11-26T09:00:00'}),
  kind: 'notification'
})

interface ColumnState {
  rows?: readonly HistoryRow[]
  hasNext?: boolean
  shownScope?: ScopeFilterValue
  isScopeLoaded?: boolean
  startOrgs?: readonly SupportStartOrg[]
}

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow, IntersectionObserver: FakeIntersectionObserver})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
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

const makeColumnProps = ({
  rows = [],
  hasNext = false,
  shownScope = {kind: 'team', id: 't1'},
  isScopeLoaded = true,
  startOrgs = []
}: ColumnState = {}) => {
  const props: ComponentProps<typeof HistoryColumn> = {
    historyRows: {
      rows,
      leftTeamNotificationIds: new Set(),
      viewerTeamIds: new Set(),
      hasNext,
      isLoadingNext: false,
      loadNext: () => ({dispose: () => {}})
    },
    historyFilters: {
      scope: shownScope,
      shownScope,
      isScopeLoaded,
      isSupportOffered: false,
      newestPageOptions: [],
      refineHistory: () => {},
      clearHistoryFilters: () => {},
      searchPages: () => {}
    },
    scopeOptionsByKind: {organization: [], team: [], page: []},
    unreadCount: 0,
    selectedRowId: null,
    isWide: true,
    startOrgs
  }
  return props
}

const renderColumn = async (columnState: ColumnState = {}) => {
  await act(async () => root.render(<HistoryColumn {...makeColumnProps(columnState)} />))
}

const renderColumnInRouter = async (columnState: ColumnState, isMailOn: boolean) => {
  Object.assign(happyWindow, {
    __ACTION__: {SUPPORT_EMAIL_ENABLED: isMailOn, SUPPORT_EMAIL_ADDRESS: 'support@parabol.co'}
  })
  const router = createTestRouter({
    routes: {
      '/notifications/history': <HistoryColumn {...makeColumnProps(columnState)} />,
      '/notifications': <div>Inbox</div>
    },
    initialEntry: '/notifications/history?about=team&teamId=t1&meeting=event1'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return router
}

const getStatus = () => container.querySelector('[role=status]')!
const getPanel = () => container.querySelector('[role=tabpanel]')!
const getClearFiltersButton = () =>
  Array.from(container.querySelectorAll('button')).find(
    ({textContent}) => textContent === 'Clear filters'
  )

test('one status region outlives a change of scope, and only its text changes', async () => {
  await renderColumn({shownScope: {kind: 'team', id: null}, hasNext: true})
  const status = getStatus()
  expect(status.textContent).toBe('Loading…')
  await renderColumn({shownScope: {kind: 'team', id: 't1'}, hasNext: false})
  expect(getStatus()).toBe(status)
  expect(status.textContent).toBe('Nothing in History matches')
  await renderColumn({shownScope: {kind: 'all'}, rows: [makeRow('n1')], hasNext: false})
  expect(getStatus()).toBe(status)
  expect(status.textContent).toBe('')
})

test('the list below it remounts under a new scope while the region stays', async () => {
  await renderColumn({shownScope: {kind: 'team', id: 't1'}, rows: [makeRow('n1')]})
  const status = getStatus()
  const rowUnderFirstScope = container.querySelector('[data-row="n1"]')
  await renderColumn({shownScope: {kind: 'team', id: 't2'}, rows: [makeRow('n1')]})
  expect(container.querySelector('[data-row="n1"]')).not.toBe(rowUnderFirstScope)
  expect(getStatus()).toBe(status)
})

test('the region holds text only, with the Clear filters button outside it', async () => {
  await renderColumn({shownScope: {kind: 'team', id: 't1'}, hasNext: false})
  const status = getStatus()
  expect(status.textContent).toBe('Nothing in History matches')
  expect(status.children).toHaveLength(0)
  expect(status.closest('[role=tabpanel]')).toBeNull()
  expect(getClearFiltersButton()).toBeDefined()
  expect(status.contains(getClearFiltersButton()!)).toBe(false)
})

test('while the scope loads it says Loading…, and shows and announces no match only once it has loaded', async () => {
  await renderColumn({hasNext: false, isScopeLoaded: false})
  expect(getStatus().textContent).toBe('Loading…')
  expect(container.textContent).not.toContain('Nothing in History matches')
  expect(getClearFiltersButton()).toBeUndefined()
  expect(getPanel().getAttribute('aria-busy')).toBe('true')
  await renderColumn({hasNext: false, isScopeLoaded: true})
  expect(getStatus().textContent).toBe('Nothing in History matches')
  expect(container.textContent).toContain('Nothing in History matches')
  expect(getClearFiltersButton()).toBeDefined()
  expect(getPanel().hasAttribute('aria-busy')).toBe(false)
})

test('the stale rows are inert while the scope loads, and the status region and panel are not', async () => {
  await renderColumn({rows: [makeRow('n1')], isScopeLoaded: false})
  const row = container.querySelector('[data-row="n1"]')!
  expect(row.closest('[inert]')).not.toBeNull()
  expect(getStatus().closest('[inert]')).toBeNull()
  expect(getPanel().hasAttribute('inert')).toBe(false)
  await renderColumn({rows: [makeRow('n1')], isScopeLoaded: true})
  expect(container.querySelector('[data-row="n1"]')!.closest('[inert]')).toBeNull()
})

const acme: SupportStartOrg = {id: 'org-acme', name: 'Acme'}

const getMessageParabol = () =>
  Array.from(container.querySelectorAll('a')).find(
    ({textContent}) => textContent === 'Message Parabol'
  )

test('with a start org the foot sits under the list, outside its scrolling panel, whatever the scope', async () => {
  await renderColumnInRouter({startOrgs: [acme], rows: [makeRow('n1')]}, true)
  const messageParabol = getMessageParabol()!
  expect(getPanel().contains(messageParabol)).toBe(false)
  expect(getPanel().nextElementSibling).toBe(messageParabol.parentElement)
  expect(getStatus().previousElementSibling).toBe(messageParabol.parentElement)
  expect(container.querySelector('a[href^="mailto:"]')!.getAttribute('aria-label')).toBe(
    'Email Parabol Support'
  )
})

test('the foot has no Email us when mail is off', async () => {
  await renderColumnInRouter({startOrgs: [acme]}, false)
  expect(getMessageParabol()).toBeDefined()
  expect(container.querySelector('a[href^="mailto:"]')).toBeNull()
})

test('without a start org there is no foot, whatever mail says', async () => {
  await renderColumnInRouter({startOrgs: []}, true)
  expect(getMessageParabol()).toBeUndefined()
  expect(container.querySelector('a[href^="mailto:"]')).toBeNull()
})

test('Message Parabol opens the new conversation in Inbox, from History', async () => {
  const router = await renderColumnInRouter({startOrgs: [acme]}, false)
  await act(async () => {
    getMessageParabol()!.click()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe('/notifications')
  expect(router.state.location.searchStr).toBe('?supportThread=new')
})
