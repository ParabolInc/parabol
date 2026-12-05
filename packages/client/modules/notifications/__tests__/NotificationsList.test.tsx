import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {NotificationListRow_notification$key} from '../../../__generated__/NotificationListRow_notification.graphql'
import type {NotificationStatusEnum} from '../../../__generated__/useInboxNotifications_viewer.graphql'
import useRefreshInterval from '../../../hooks/useRefreshInterval'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import {MIN} from '../../../utils/date/relativeDate'
import type {InboxSections} from '../getInboxSections'
import NotificationsList from '../NotificationsList'
import type {InboxNotification} from '../useInboxNotifications'

interface RowProps {
  notification: {id: string}
  isSelected: boolean
  now: number
  replace: boolean
}

jest.mock('../../../hooks/useRefreshInterval', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../NotificationListRow', () => ({
  __esModule: true,
  default: ({notification, isSelected, now, replace}: RowProps) => (
    <div
      data-row={notification.id}
      data-selected={String(isSelected)}
      data-now={String(now)}
      data-replace={String(replace)}
    />
  )
}))

const clockTime = Date.parse('2026-12-03T12:00:00.000Z')
const capLine = 'Showing your newest 500 notifications.'

let root: Root
let container: HTMLElement

beforeAll(() => {
  jest.useFakeTimers({now: clockTime})
})

afterAll(async () => {
  jest.useRealTimers()
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  jest.mocked(useRefreshInterval).mockClear()
  onClearFilters.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const makeNotification = (
  id: string,
  status: NotificationStatusEnum = 'UNREAD'
): InboxNotification => ({
  id,
  status,
  searchText: '',
  notificationRef: {id} as unknown as NotificationListRow_notification$key
})

interface RenderOptions {
  sections: InboxSections
  selectedId?: string | null
  isWide?: boolean
  hasMoreThanCap?: boolean
  query?: string
  isFiltered?: boolean
}

const onClearFilters = jest.fn()

const renderList = async ({
  sections,
  selectedId = null,
  isWide = false,
  hasMoreThanCap = false,
  query = '',
  isFiltered = query !== ''
}: RenderOptions) => {
  await act(async () =>
    root.render(
      <NotificationsList
        sections={sections}
        selectedId={selectedId}
        isWide={isWide}
        hasMoreThanCap={hasMoreThanCap}
        query={query}
        isFiltered={isFiltered}
        onClearFilters={onClearFilters}
      />
    )
  )
  return Array.from(container.querySelectorAll<HTMLElement>('[data-row]'))
}

const getHeadings = () => Array.from(container.querySelectorAll('h2'))
const getHeadingTexts = () => getHeadings().map(({textContent}) => textContent)
const getLists = () => Array.from(container.querySelectorAll('ul'))

const unreadAndReadSections: InboxSections = {
  unread: [makeNotification('n1'), makeNotification('n2')],
  read: [makeNotification('n3', 'READ')]
}

test('draws one row per notification, newest first, with one shared clock', async () => {
  const rows = await renderList({sections: unreadAndReadSections})
  expect(rows.map((row) => row.dataset.row)).toEqual(['n1', 'n2', 'n3'])
  expect(rows.map((row) => row.dataset.now)).toEqual(Array(3).fill(String(clockTime)))
  expect(useRefreshInterval).toHaveBeenCalledTimes(1)
  expect(useRefreshInterval).toHaveBeenCalledWith(MIN)
})

test('draws each section’s rows as the items of its own list', async () => {
  await renderList({sections: unreadAndReadSections})
  const lists = getLists()
  expect(lists).toHaveLength(2)
  const itemsByList = lists.map((list) => Array.from(list.children))
  expect(itemsByList.map((items) => items.map((item) => item.tagName))).toEqual([
    ['LI', 'LI'],
    ['LI']
  ])
  expect(
    itemsByList.map((items) => items.map((item) => item.querySelectorAll('[data-row]').length))
  ).toEqual([[1, 1], [1]])
})

test('marks the selected row', async () => {
  const rows = await renderList({
    sections: {
      unread: [makeNotification('n1')],
      read: [makeNotification('n2', 'READ'), makeNotification('n3', 'READ')]
    },
    selectedId: 'n2'
  })
  expect(rows.map((row) => row.dataset.selected)).toEqual(['false', 'true', 'false'])
})

test('marks no row when nothing is selected', async () => {
  const rows = await renderList({
    sections: {unread: [makeNotification('n1')], read: [makeNotification('n2', 'READ')]},
    selectedId: null
  })
  expect(rows.map((row) => row.dataset.selected)).toEqual(['false', 'false'])
})

test.each([true, false])('passes isWide=%s to every row as replace', async (isWide) => {
  const rows = await renderList({
    sections: {unread: [makeNotification('n1')], read: [makeNotification('n2', 'READ')]},
    isWide
  })
  expect(rows.map((row) => row.dataset.replace)).toEqual([String(isWide), String(isWide)])
})

test('draws Unread with its count, then Read · last 30 days', async () => {
  const rows = await renderList({sections: unreadAndReadSections})
  expect(getHeadingTexts()).toEqual(['Unread · 2', 'Read · last 30 days'])
  const [unreadHeading, readHeading] = getHeadings()
  const followingPosition = Node.DOCUMENT_POSITION_FOLLOWING
  expect(unreadHeading!.compareDocumentPosition(rows[0]!)).toBe(followingPosition)
  expect(rows[1]!.compareDocumentPosition(readHeading!)).toBe(followingPosition)
  expect(readHeading!.compareDocumentPosition(rows[2]!)).toBe(followingPosition)
})

test('counts only unread rows in the Unread heading, and drops the count at none', async () => {
  await renderList({
    sections: {unread: [makeNotification('u1'), makeNotification('h1', 'READ')], read: []}
  })
  expect(getHeadingTexts()).toEqual(['Unread · 1'])
  await renderList({sections: {unread: [makeNotification('h1', 'READ')], read: []}})
  expect(getHeadingTexts()).toEqual(['Unread'])
})

test('leaves out a section with no rows', async () => {
  const readOnlyRows = await renderList({
    sections: {unread: [], read: [makeNotification('r1', 'READ')]}
  })
  expect(getHeadingTexts()).toEqual(['Read · last 30 days'])
  expect(getLists()).toHaveLength(1)
  expect(readOnlyRows.map((row) => row.dataset.row)).toEqual(['r1'])
  const unreadOnlyRows = await renderList({
    sections: {unread: [makeNotification('u1')], read: []}
  })
  expect(getHeadingTexts()).toEqual(['Unread · 1'])
  expect(getLists()).toHaveLength(1)
  expect(unreadOnlyRows.map((row) => row.dataset.row)).toEqual(['u1'])
})

test('each section’s rows are a list named by its heading', async () => {
  await renderList({sections: unreadAndReadSections})
  const headingIds = getHeadings().map(({id}) => id)
  expect(headingIds.every((id) => id !== '')).toBe(true)
  expect(new Set(headingIds).size).toBe(2)
  expect(getLists().map((list) => list.getAttribute('aria-labelledby'))).toEqual(headingIds)
})

test('says the list stops at the newest 500', async () => {
  await renderList({sections: unreadAndReadSections, hasMoreThanCap: true})
  const capParagraph = Array.from(container.querySelectorAll('p')).find(
    ({textContent}) => textContent === capLine
  )
  expect(capParagraph).toBeDefined()
  expect(getLists()[1]!.compareDocumentPosition(capParagraph!)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING
  )
  await renderList({sections: unreadAndReadSections, hasMoreThanCap: false})
  expect(container.textContent).not.toContain(capLine)
})

test('says the Inbox is empty', async () => {
  const rows = await renderList({sections: {unread: [], read: []}})
  expect(rows).toEqual([])
  expect(container.textContent).toBe('Nothing here yet')
  expect(getHeadings()).toHaveLength(0)
})

test('still says the list stops at the newest 500 when none of them can be shown', async () => {
  await renderList({sections: {unread: [], read: []}, hasMoreThanCap: true})
  expect(Array.from(container.querySelectorAll('p')).map(({textContent}) => textContent)).toEqual([
    'Nothing here yet',
    capLine
  ])
  expect(getHeadings()).toHaveLength(0)
})

const getResultsStatus = () => container.querySelector('[role=status]')!

test('announces how many results a search found', async () => {
  await renderList({
    sections: {unread: [makeNotification('n2')], read: [makeNotification('n3', 'READ')]},
    query: 'Ana'
  })
  const resultsStatus = getResultsStatus()
  expect(resultsStatus.textContent).toBe('2 results for “Ana”')
  expect(resultsStatus.compareDocumentPosition(getHeadings()[0]!)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING
  )
  await renderList({sections: unreadAndReadSections})
  expect(getResultsStatus()).toBe(resultsStatus)
  expect(resultsStatus.textContent).toBe('')
})

test('says nothing matches, and Clear search and filters clears them', async () => {
  const rows = await renderList({sections: {unread: [], read: []}, query: 'zz'})
  expect(rows).toEqual([])
  expect(getHeadings()).toHaveLength(0)
  expect(container.textContent).not.toContain('Nothing here yet')
  expect(container.textContent).toContain('Nothing in Inbox matches')
  expect(getResultsStatus().textContent).toBe('0 results for “zz”')
  const clearButton = Array.from(container.querySelectorAll('button')).find(
    ({textContent}) => textContent === 'Clear search and filters'
  )!
  expect(clearButton.type).toBe('button')
  await act(async () => clearButton.click())
  expect(onClearFilters).toHaveBeenCalledTimes(1)
})

test('says nothing matches while filtered with no search text', async () => {
  await renderList({sections: {unread: [], read: []}, isFiltered: true})
  expect(container.textContent).toBe('Nothing in Inbox matchesClear search and filters')
  expect(getResultsStatus().textContent).toBe('')
})

test('no no-match state while a search has results', async () => {
  await renderList({sections: unreadAndReadSections, query: 'Ana'})
  expect(container.textContent).not.toContain('Nothing in Inbox matches')
  expect(container.querySelector('button')).toBeNull()
})
