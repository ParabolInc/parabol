import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import makeInboxNotification from '../../__tests__/makeInboxNotification'
import HistoryList from '../HistoryList'
import type {
  HistoryMeetingRowData,
  HistoryRow,
  HistorySupportThreadRowData,
  HistoryWhatsNewRowData
} from '../HistoryRow'
import type useHistoryRows from '../useHistoryRows'

jest.mock('../HistoryMeetingRow', () => ({
  __esModule: true,
  default: ({timelineEvent, isSelected}: {timelineEvent: {id: string}; isSelected: boolean}) =>
    jest.requireActual('react').createElement('a', {
      'data-row': timelineEvent.id,
      'data-selected': isSelected,
      id: `notification-row-${timelineEvent.id}`,
      tabIndex: -1
    })
}))
jest.mock('../../NotificationListRow', () => ({
  __esModule: true,
  default: ({notification, list}: {notification: {id: string}; list: string}) =>
    jest.requireActual('react').createElement('a', {
      'data-row': notification.id,
      'data-list': list,
      id: `notification-row-${notification.id}`,
      tabIndex: -1
    })
}))

jest.mock('../../whatsNew/WhatsNewListRow', () => ({
  __esModule: true,
  default: ({
    whatsNewEntry,
    isSelected,
    list
  }: {
    whatsNewEntry: {id: string}
    isSelected: boolean
    list: string
  }) =>
    jest.requireActual('react').createElement('a', {
      'data-row': whatsNewEntry.id,
      'data-selected': isSelected,
      'data-list': list,
      id: `notification-row-${whatsNewEntry.id}`,
      tabIndex: -1
    })
}))

jest.mock('../../support/SupportThreadListRow', () => ({
  __esModule: true,
  default: ({thread, isSelected}: {thread: {id: string}; isSelected: boolean}) =>
    jest.requireActual('react').createElement('a', {
      'data-row': thread.id,
      'data-selected': isSelected,
      'data-kind': 'supportThread',
      id: `notification-row-${thread.id}`,
      tabIndex: -1
    })
}))

interface ObservedSentinel {
  reportVisible: () => void
}
const observedSentinels: ObservedSentinel[] = []
const observedElements: Element[] = []

class FakeIntersectionObserver {
  constructor(callback: (entries: {intersectionRatio: number}[]) => void) {
    observedSentinels.push({reportVisible: () => callback([{intersectionRatio: 1}])})
  }
  observe(element: Element) {
    observedElements.push(element)
  }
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
      ' $fragmentSpreads': {HistoryMeetingRow_timelineEvent: true}
    } as const,
    {id}
  )
})

const makeWhatsNewRow = (id: string, createdAt: string): HistoryWhatsNewRowData => ({
  kind: 'whatsNew',
  id,
  createdAt,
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

const onClearFilters = jest.fn()
const onStatusChange = jest.fn()

const makeHistoryRows = (
  rows: readonly HistoryRow[],
  hasNext: boolean,
  isLoadingNext = false
): ReturnType<typeof useHistoryRows> => ({
  rows,
  leftTeamNotificationIds: new Set(),
  viewerTeamIds: new Set(),
  hasNext,
  isLoadingNext,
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
  observedElements.length = 0
  loadNext.mockClear()
  onClearFilters.mockClear()
  onStatusChange.mockClear()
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
  isLoadingNext?: boolean
  isFiltered?: boolean
  isSupportScope?: boolean
  isScopeLoaded?: boolean
}

const renderList = async (
  rows: readonly HistoryRow[],
  {
    selectedId = null,
    hasNext = true,
    isLoadingNext = false,
    isFiltered = false,
    isSupportScope = false,
    isScopeLoaded = true
  }: RenderOptions = {}
) => {
  await act(async () =>
    root.render(
      <HistoryList
        historyRows={makeHistoryRows(rows, hasNext, isLoadingNext)}
        selectedId={selectedId}
        isWide
        isFiltered={isFiltered}
        isSupportScope={isSupportScope}
        isScopeLoaded={isScopeLoaded}
        onClearFilters={onClearFilters}
        onStatusChange={onStatusChange}
      />
    )
  )
}

const buttonNamed = (name: string) =>
  Array.from(container.querySelectorAll('button')).find(({textContent}) => textContent === name)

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

test('filtered with nothing matching yet, a quiet Loading… line shows while more pages can load', async () => {
  await renderList([], {hasNext: true, isFiltered: true})
  expect(container.textContent).toBe('Loading…')
  expect(observedSentinels).toHaveLength(1)
})

test('filtered with nothing matching and no more pages, Nothing in History matches offers Clear filters', async () => {
  await renderList([], {hasNext: false, isFiltered: true})
  expect(container.textContent).toBe('Nothing in History matchesClear filters')
  await act(async () => buttonNamed('Clear filters')!.click())
  expect(onClearFilters).toHaveBeenCalledTimes(1)
  expect(buttonNamed('Look further back')).toBeUndefined()
})

test('Support with no conversations says so, announces it and offers Clear filters', async () => {
  await renderList([], {hasNext: false, isFiltered: true, isSupportScope: true})
  expect(container.textContent).toBe('No conversations with Parabol Support yetClear filters')
  expect(onStatusChange).toHaveBeenLastCalledWith('No conversations with Parabol Support yet')
  await act(async () => buttonNamed('Clear filters')!.click())
  expect(onClearFilters).toHaveBeenCalledTimes(1)
})

const loadPageWithNoMatch = async (rows: readonly HistoryRow[]) => {
  observedSentinels[0]!.reportVisible()
  await renderList(rows, {isLoadingNext: true, isFiltered: true})
  await renderList(rows, {isLoadingNext: false, isFiltered: true})
}

test('after three pages with no match, it stops, says so, and offers Look further back', async () => {
  await renderList([], {isFiltered: true})
  await loadPageWithNoMatch([])
  await loadPageWithNoMatch([])
  expect(container.textContent).toBe('Loading…')
  await loadPageWithNoMatch([])
  expect(loadNext).toHaveBeenCalledTimes(3)
  expect(container.textContent).toBe('Nothing in History matchesClear filtersLook further back')
  await act(async () => buttonNamed('Look further back')!.click())
  expect(loadNext).toHaveBeenCalledTimes(4)
  expect(loadNext).toHaveBeenLastCalledWith(50)
  expect(buttonNamed('Look further back')!.getAttribute('aria-disabled')).toBe('true')
})

test('rows that match stay above Look further back once loading stops', async () => {
  const matchingRows = [makeMeetingRow('e1', '2026-11-22T10:00:00')]
  await renderList(matchingRows, {isFiltered: true})
  await loadPageWithNoMatch(matchingRows)
  await loadPageWithNoMatch(matchingRows)
  await loadPageWithNoMatch(matchingRows)
  expect(container.querySelector('[data-row="e1"]')).not.toBeNull()
  expect(container.textContent).not.toContain('Nothing in History matches')
  expect(buttonNamed('Look further back')).toBeDefined()
})

const getReportedStatus = () => onStatusChange.mock.calls.at(-1)![0]

test('reports Loading… while it looks for rows, then Nothing in History matches once it is done', async () => {
  await renderList([], {hasNext: true, isFiltered: true})
  expect(getReportedStatus()).toBe('Loading…')
  await renderList([], {hasNext: false, isFiltered: true})
  expect(getReportedStatus()).toBe('Nothing in History matches')
  await renderList(rowsAcrossDividers, {hasNext: false, isFiltered: true})
  expect(getReportedStatus()).toBe('')
})

test('reports nothing for Nothing here yet or for rows', async () => {
  await renderList([], {hasNext: false})
  expect(getReportedStatus()).toBe('')
  expect(container.textContent).toBe('Nothing here yet')
  await renderList(rowsAcrossDividers)
  expect(getReportedStatus()).toBe('')
})

test('takes its report back when it unmounts', async () => {
  await renderList([], {hasNext: true, isFiltered: true})
  expect(getReportedStatus()).toBe('Loading…')
  await act(async () => root.render(null))
  expect(getReportedStatus()).toBe('')
})

test('has no status region of its own, so the one above it can outlive it', async () => {
  await renderList([], {hasNext: false, isFiltered: true})
  expect(container.querySelector('[role=status]')).toBeNull()
  expect(buttonNamed('Clear filters')).toBeDefined()
})

test('while the scope is still loading an empty list says Loading…, never Nothing in History matches', async () => {
  await renderList([], {hasNext: false, isFiltered: true, isScopeLoaded: false})
  expect(container.textContent).toBe('Loading…')
  expect(getReportedStatus()).toBe('Loading…')
  expect(buttonNamed('Clear filters')).toBeUndefined()
  await renderList([], {hasNext: false, isFiltered: true, isScopeLoaded: true})
  expect(container.textContent).toBe('Nothing in History matchesClear filters')
  expect(getReportedStatus()).toBe('Nothing in History matches')
})

test('while the scope is still loading rows that show are not reported', async () => {
  await renderList(rowsAcrossDividers, {isFiltered: true, isScopeLoaded: false})
  expect(getReportedStatus()).toBe('')
})

test('while the scope is still loading it renders no sentinel, so the old list does not page', async () => {
  await renderList(rowsAcrossDividers, {isScopeLoaded: false})
  expect(observedElements).toHaveLength(0)
  await renderList(rowsAcrossDividers, {isScopeLoaded: true})
  expect(observedElements).toHaveLength(1)
})

test('Look further back hands focus to the first row its page adds', async () => {
  const matchingRows = [makeMeetingRow('e1', '2026-11-22T10:00:00')]
  await renderList(matchingRows, {isFiltered: true})
  await loadPageWithNoMatch(matchingRows)
  await loadPageWithNoMatch(matchingRows)
  await loadPageWithNoMatch(matchingRows)
  const lookFurtherBackButton = buttonNamed('Look further back')!
  act(() => lookFurtherBackButton.focus())
  expect(document.activeElement).toBe(lookFurtherBackButton)
  await act(async () => lookFurtherBackButton.click())
  expect(document.activeElement).toBe(lookFurtherBackButton)
  const olderRows = [
    makeMeetingRow('e2', '2026-11-05T10:00:00'),
    makeMeetingRow('e3', '2026-10-14T10:00:00')
  ]
  await renderList([...matchingRows, ...olderRows], {isLoadingNext: false, isFiltered: true})
  expect(document.activeElement).toBe(container.querySelector('[data-row="e2"]'))
})

test('Look further back leaves focus alone when the viewer has moved on before the page lands', async () => {
  const matchingRows = [makeMeetingRow('e1', '2026-11-22T10:00:00')]
  await renderList(matchingRows, {isFiltered: true})
  await loadPageWithNoMatch(matchingRows)
  await loadPageWithNoMatch(matchingRows)
  await loadPageWithNoMatch(matchingRows)
  await act(async () => buttonNamed('Look further back')!.click())
  const otherControl = document.body.appendChild(document.createElement('button'))
  act(() => otherControl.focus())
  await renderList([...matchingRows, makeMeetingRow('e2', '2026-11-05T10:00:00')], {
    isFiltered: true
  })
  expect(document.activeElement).toBe(otherControl)
  otherControl.remove()
})

test('Look further back skips a row a live notification put above it and focuses the first row its page adds', async () => {
  const matchingRows = [makeMeetingRow('e1', '2026-11-22T10:00:00')]
  await renderList(matchingRows, {isFiltered: true})
  await loadPageWithNoMatch(matchingRows)
  await loadPageWithNoMatch(matchingRows)
  await loadPageWithNoMatch(matchingRows)
  await act(async () => buttonNamed('Look further back')!.click())
  const liveRow = makeMeetingRow('e0', '2026-11-26T14:00:00')
  await renderList([liveRow, ...matchingRows], {isFiltered: true, isLoadingNext: true})
  expect(document.activeElement).toBe(document.body)
  const olderRows = [
    makeMeetingRow('e2', '2026-11-05T10:00:00'),
    makeMeetingRow('e3', '2026-10-14T10:00:00')
  ]
  await renderList([liveRow, ...matchingRows, ...olderRows], {isFiltered: true})
  expect(document.activeElement).toBe(container.querySelector('[data-row="e2"]'))
})

const capAndLookFurtherBack = async (rows: readonly HistoryRow[]) => {
  await renderList(rows, {isFiltered: true})
  await loadPageWithNoMatch(rows)
  await loadPageWithNoMatch(rows)
  await loadPageWithNoMatch(rows)
  const lookFurtherBackButton = buttonNamed('Look further back')!
  act(() => lookFurtherBackButton.focus())
  await act(async () => lookFurtherBackButton.click())
  return lookFurtherBackButton
}

test('Look further back stays mounted, busy and focused through three empty pages', async () => {
  const lookFurtherBackButton = await capAndLookFurtherBack([])
  expect(loadNext).toHaveBeenCalledTimes(4)
  expect(lookFurtherBackButton.getAttribute('aria-disabled')).toBe('true')
  expect(lookFurtherBackButton.hasAttribute('disabled')).toBe(false)
  await act(async () => lookFurtherBackButton.click())
  expect(loadNext).toHaveBeenCalledTimes(4)
  await renderList([], {isLoadingNext: true, isFiltered: true})
  await renderList([], {isLoadingNext: false, isFiltered: true})
  await loadPageWithNoMatch([])
  expect(buttonNamed('Look further back')).toBe(lookFurtherBackButton)
  expect(document.activeElement).toBe(lookFurtherBackButton)
  await loadPageWithNoMatch([])
  expect(buttonNamed('Look further back')).toBe(lookFurtherBackButton)
  expect(lookFurtherBackButton.hasAttribute('aria-disabled')).toBe(false)
  expect(document.activeElement).toBe(lookFurtherBackButton)
  expect(container.textContent).toBe('Nothing in History matchesClear filtersLook further back')
})

test('a live row landing above the list keeps Look further back busy, mounted and focused', async () => {
  const matchingRows = [makeMeetingRow('e1', '2026-11-22T10:00:00')]
  const lookFurtherBackButton = await capAndLookFurtherBack(matchingRows)
  const liveRows = [makeMeetingRow('e0', '2026-11-26T14:00:00'), ...matchingRows]
  await renderList(liveRows, {isLoadingNext: true, isFiltered: true})
  expect(buttonNamed('Look further back')).toBe(lookFurtherBackButton)
  expect(lookFurtherBackButton.getAttribute('aria-disabled')).toBe('true')
  expect(document.activeElement).toBe(lookFurtherBackButton)
  await renderList(liveRows, {isFiltered: true})
  expect(buttonNamed('Look further back')).toBe(lookFurtherBackButton)
  expect(lookFurtherBackButton.getAttribute('aria-disabled')).toBe('true')
  expect(document.activeElement).toBe(lookFurtherBackButton)
})

test('a row leaving during the load still ends Look further back once an older row lands', async () => {
  const keptRow = makeMeetingRow('e2', '2026-11-20T10:00:00')
  const matchingRows = [makeMeetingRow('e1', '2026-11-22T10:00:00'), keptRow]
  await capAndLookFurtherBack(matchingRows)
  await renderList([keptRow], {isLoadingNext: true, isFiltered: true})
  expect(buttonNamed('Look further back')!.getAttribute('aria-disabled')).toBe('true')
  await renderList([keptRow, makeMeetingRow('e3', '2026-11-05T10:00:00')], {isFiltered: true})
  expect(buttonNamed('Look further back')).toBeUndefined()
  expect(document.activeElement).toBe(container.querySelector('[data-row="e3"]'))
})

test('History running out while looking further back with nothing found puts focus on Clear filters', async () => {
  await capAndLookFurtherBack([])
  await renderList([], {isLoadingNext: true, isFiltered: true})
  await renderList([], {hasNext: false, isFiltered: true})
  expect(buttonNamed('Look further back')).toBeUndefined()
  expect(document.activeElement).toBe(buttonNamed('Clear filters'))
})

test('History running out while looking further back with rows listed puts focus on the last row', async () => {
  const matchingRows = [
    makeMeetingRow('e1', '2026-11-22T10:00:00'),
    makeMeetingRow('e2', '2026-11-05T10:00:00')
  ]
  await capAndLookFurtherBack(matchingRows)
  await renderList(matchingRows, {isLoadingNext: true, isFiltered: true})
  await renderList(matchingRows, {hasNext: false, isFiltered: true})
  expect(buttonNamed('Look further back')).toBeUndefined()
  expect(document.activeElement).toBe(container.querySelector('[data-row="e2"]'))
})

test('History running out when nobody looked further back leaves focus alone', async () => {
  const matchingRows = [makeMeetingRow('e1', '2026-11-22T10:00:00')]
  await renderList(matchingRows, {isFiltered: true})
  await renderList(matchingRows, {hasNext: false, isFiltered: true})
  expect(document.activeElement).toBe(document.body)
})

test('unfiltered and empty with no more pages still says Nothing here yet', async () => {
  await renderList([], {hasNext: false, isFiltered: false})
  expect(container.textContent).toBe('Nothing here yet')
})

test('renders a What’s new row under its date', async () => {
  await renderList(
    [
      makeNotificationRow('n1', '2026-11-26T09:00:00'),
      makeWhatsNewRow('WhatsNew:fixtureEntry', '2026-11-22T11:00:00'),
      makeMeetingRow('e1', '2026-11-22T10:00:00')
    ],
    {selectedId: 'WhatsNew:fixtureEntry'}
  )
  const sections = Array.from(container.querySelectorAll('h2')).map((heading) => ({
    heading: heading.textContent,
    rowIds: Array.from(
      container.querySelectorAll(`ul[aria-labelledby="${heading.id}"] [data-row]`)
    ).map((row) => row.getAttribute('data-row'))
  }))
  expect(sections).toEqual([
    {heading: 'Today', rowIds: ['n1']},
    {heading: 'Last 7 days', rowIds: ['WhatsNew:fixtureEntry', 'e1']}
  ])
  const whatsNewRow = container.querySelector('[data-row="WhatsNew:fixtureEntry"]')!
  expect(whatsNewRow.getAttribute('data-list')).toBe('history')
  expect(whatsNewRow.getAttribute('data-selected')).toBe('true')
})

const makeSupportThreadRow = (id: string, lastMessageAt: string): HistorySupportThreadRowData => ({
  kind: 'supportThread',
  id,
  createdAt: lastMessageAt,
  burstCandidate: null,
  burst: null,
  scope: {kind: 'organization', option: {id: 'org1', name: 'Acme'}},
  supportThreadRef: Object.assign(
    {
      ' $fragmentSpreads': {SupportThreadListRow_thread: true}
    } as const,
    {id}
  )
})

test('renders a conversation row under the date of its latest message, marked when selected', async () => {
  await renderList(
    [
      makeSupportThreadRow('supportThread:open', '2026-11-26T11:00:00'),
      makeNotificationRow('n1', '2026-11-26T09:00:00'),
      makeSupportThreadRow('supportThread:resolved', '2026-11-22T11:00:00'),
      makeMeetingRow('e1', '2026-11-22T10:00:00')
    ],
    {selectedId: 'supportThread:resolved'}
  )
  const sections = Array.from(container.querySelectorAll('h2')).map((heading) => ({
    heading: heading.textContent,
    rowIds: Array.from(
      container.querySelectorAll(`ul[aria-labelledby="${heading.id}"] [data-row]`)
    ).map((row) => row.getAttribute('data-row'))
  }))
  expect(sections).toEqual([
    {heading: 'Today', rowIds: ['supportThread:open', 'n1']},
    {heading: 'Last 7 days', rowIds: ['supportThread:resolved', 'e1']}
  ])
  const selectedThreadRow = container.querySelector('[data-row="supportThread:resolved"]')!
  expect(selectedThreadRow.getAttribute('data-kind')).toBe('supportThread')
  expect(selectedThreadRow.getAttribute('data-selected')).toBe('true')
  expect(
    container.querySelector('[data-row="supportThread:open"]')!.getAttribute('data-selected')
  ).toBe('false')
})
