import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ComponentProps} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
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
  container.remove()
})

const renderColumn = async ({
  rows = [],
  hasNext = false,
  shownScope = {kind: 'team', id: 't1'},
  isScopeLoaded = true
}: ColumnState = {}) => {
  const props: ComponentProps<typeof HistoryColumn> = {
    historyRows: {
      rows,
      timelineEventRefsById: new Map(),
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
      newestPageOptions: [],
      refineHistory: () => {},
      clearHistoryFilters: () => {},
      searchPages: () => {}
    },
    scopeOptionsByKind: {organization: [], team: [], page: []},
    unreadCount: 0,
    selectedRowId: null,
    isWide: true
  }
  await act(async () => root.render(<HistoryColumn {...props} />))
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
