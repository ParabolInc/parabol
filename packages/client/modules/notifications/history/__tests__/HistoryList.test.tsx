import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import makeInboxNotification from '../../__tests__/makeInboxNotification'
import HistoryList from '../HistoryList'
import type {HistoryMeetingRowData, HistoryRow} from '../HistoryRow'
import type useHistoryRows from '../useHistoryRows'

jest.mock('../HistoryMeetingRow', () => ({
  __esModule: true,
  default: ({timelineEvent, isSelected}: {timelineEvent: {id: string}; isSelected: boolean}) =>
    jest
      .requireActual('react')
      .createElement('a', {'data-row': timelineEvent.id, 'data-selected': isSelected})
}))
jest.mock('../../NotificationListRow', () => ({
  __esModule: true,
  default: ({notification, list}: {notification: {id: string}; list: string}) =>
    jest.requireActual('react').createElement('a', {'data-row': notification.id, 'data-list': list})
}))

interface ObservedSentinel {
  reportVisible: () => void
}
const observedSentinels: ObservedSentinel[] = []

class FakeIntersectionObserver {
  constructor(callback: (entries: {intersectionRatio: number}[]) => void) {
    observedSentinels.push({reportVisible: () => callback([{intersectionRatio: 1}])})
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

const now = new Date('2026-11-26T15:00:00')

const makeMeetingRow = (id: string, createdAt: string): HistoryMeetingRowData => ({
  kind: 'meeting',
  id,
  createdAt,
  burstCandidate: null,
  burst: null,
  scope: {kind: 'team', option: {id: 'team1', name: 'C Team'}},
  timelineEventRef: Object.assign(
    {
      ' $fragmentSpreads': {
        TimelineEvent_timelineEvent: true,
        HistoryMeetingRow_timelineEvent: true
      }
    } as const,
    {id}
  )
})

const makeNotificationRow = (id: string, createdAt: string): HistoryRow => ({
  ...makeInboxNotification(id, 'UNREAD', {createdAt}),
  kind: 'notification'
})

const rowsAcrossDividers: HistoryRow[] = [
  makeNotificationRow('n1', '2026-11-26T09:00:00'),
  makeMeetingRow('e1', '2026-11-22T10:00:00'),
  makeNotificationRow('n2', '2026-11-20T10:00:00'),
  makeMeetingRow('e2', '2026-11-05T10:00:00'),
  makeNotificationRow('n3', '2026-10-14T10:00:00')
]

const loadNext = jest.fn()

const makeHistoryRows = (
  rows: readonly HistoryRow[],
  hasNext: boolean
): ReturnType<typeof useHistoryRows> => ({
  rows,
  timelineEventRefsById: new Map(),
  leftTeamNotificationIds: new Set(),
  hasNext,
  isLoadingNext: false,
  loadNext
})

let root: Root
let container: HTMLElement
let consoleError: jest.SpyInstance

beforeAll(() => {
  Object.assign(globalThis, {IntersectionObserver: FakeIntersectionObserver})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  jest.useFakeTimers({now})
  observedSentinels.length = 0
  loadNext.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  try {
    await act(async () => root.unmount())
    container.remove()
    jest.useRealTimers()
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

interface RenderOptions {
  selectedId?: string | null
  hasNext?: boolean
}

const renderList = async (
  rows: readonly HistoryRow[],
  {selectedId = null, hasNext = true}: RenderOptions = {}
) => {
  await act(async () =>
    root.render(
      <HistoryList historyRows={makeHistoryRows(rows, hasNext)} selectedId={selectedId} isWide />
    )
  )
}

test('draws the date dividers in order, each over its own rows', async () => {
  await renderList(rowsAcrossDividers)
  const sections = Array.from(container.querySelectorAll('h2')).map((heading) => ({
    heading: heading.textContent,
    rowIds: Array.from(
      container.querySelectorAll(`ul[aria-labelledby="${heading.id}"] [data-row]`)
    ).map((row) => row.getAttribute('data-row'))
  }))
  expect(sections).toEqual([
    {heading: 'Today', rowIds: ['n1']},
    {heading: 'Last 7 days', rowIds: ['e1', 'n2']},
    {heading: 'Earlier in November', rowIds: ['e2']},
    {heading: 'Before November', rowIds: ['n3']}
  ])
})

test('notification rows are drawn as History rows', async () => {
  await renderList(rowsAcrossDividers)
  const notificationRows = Array.from(container.querySelectorAll('[data-list]'))
  expect(notificationRows.map((row) => row.getAttribute('data-list'))).toEqual([
    'history',
    'history',
    'history'
  ])
})

test('marks the selected row', async () => {
  await renderList(rowsAcrossDividers, {selectedId: 'e1'})
  expect(container.querySelector('[data-row="e1"]')!.getAttribute('data-selected')).toBe('true')
  expect(container.querySelector('[data-row="e2"]')!.getAttribute('data-selected')).toBe('false')
})

test('an empty History with no more pages says Nothing here yet', async () => {
  await renderList([], {hasNext: false})
  expect(container.textContent).toBe('Nothing here yet')
  expect(container.querySelector('h2')).toBeNull()
})

test('an empty first page with more pages to load does not say Nothing here yet', async () => {
  await renderList([], {hasNext: true})
  expect(container.textContent).toBe('')
  expect(observedSentinels).toHaveLength(1)
})

test('reaching the bottom asks for the next 50', async () => {
  await renderList(rowsAcrossDividers)
  expect(observedSentinels).toHaveLength(1)
  observedSentinels[0]!.reportVisible()
  expect(loadNext).toHaveBeenCalledTimes(1)
  expect(loadNext).toHaveBeenCalledWith(50)
})
