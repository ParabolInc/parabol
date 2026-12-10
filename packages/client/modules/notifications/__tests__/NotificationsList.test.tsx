import '../../../tiptap/extensions/__tests__/installHappyDom'
import {Outlet, RouterProvider} from '@tanstack/react-router'
import {act, type ComponentProps, useSyncExternalStore} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import useRefreshInterval from '../../../hooks/useRefreshInterval'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import {MIN} from '../../../utils/date/relativeDate'
import sleep from '../../../utils/sleep'
import getInboxRowIds from '../getInboxRowIds'
import type {InboxSections} from '../getInboxSections'
import NotificationsList from '../NotificationsList'
import makeInboxSupportThread from '../support/__tests__/makeInboxSupportThread'
import makeInboxWhatsNewEntry from '../whatsNew/__tests__/makeInboxWhatsNewEntry'
import makeInboxNotification from './makeInboxNotification'

interface RowProps {
  notification: {id: string}
  isSelected: boolean
  now: number
  replace: boolean
  burst: {notificationIds: readonly string[]} | null
}

jest.mock('../../../hooks/useRefreshInterval', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../NotificationListRow', () => ({
  __esModule: true,
  default: ({notification, isSelected, now, replace, burst}: RowProps) => (
    <div
      data-row={notification.id}
      data-selected={String(isSelected)}
      data-now={String(now)}
      data-replace={String(replace)}
      data-burst={burst?.notificationIds.join(' ') ?? ''}
    />
  )
}))

interface WhatsNewCardProps {
  whatsNewEntry: {id: string}
  isSelected: boolean
  isHeldRead: boolean
  replace: boolean
}

jest.mock('../whatsNew/WhatsNewCard', () => ({
  __esModule: true,
  default: ({whatsNewEntry, isSelected, isHeldRead, replace}: WhatsNewCardProps) => (
    <div
      data-row={whatsNewEntry.id}
      data-kind='card'
      data-selected={String(isSelected)}
      data-held-read={String(isHeldRead)}
      data-replace={String(replace)}
    />
  )
}))

interface WhatsNewListRowProps {
  whatsNewEntry: {id: string}
  isSelected: boolean
}

jest.mock('../whatsNew/WhatsNewListRow', () => ({
  __esModule: true,
  default: ({whatsNewEntry, isSelected}: WhatsNewListRowProps) => (
    <div data-row={whatsNewEntry.id} data-kind='entryRow' data-selected={String(isSelected)} />
  )
}))

interface SupportThreadRowProps {
  thread: {id: string}
  isSelected: boolean
  replace: boolean
}

jest.mock('../support/SupportThreadRow', () => ({
  __esModule: true,
  default: ({thread, isSelected, replace}: SupportThreadRowProps) => (
    <div
      data-row={thread.id}
      data-kind='supportThread'
      data-selected={String(isSelected)}
      data-replace={String(replace)}
    />
  )
}))

const clockTime = Date.parse('2026-12-03T12:00:00.000Z')
const capLine = 'Showing your newest 500 notifications. Older ones are in History.'

type ListProps = ComponentProps<typeof NotificationsList>

let listProps: ListProps
const listPropsSubscribers = new Set<() => void>()

const subscribeToListProps = (onChange: () => void) => {
  listPropsSubscribers.add(onChange)
  return () => {
    listPropsSubscribers.delete(onChange)
  }
}

const getListProps = () => listProps

const ListUnderTest = () => {
  const props = useSyncExternalStore(subscribeToListProps, getListProps)
  return (
    <>
      <NotificationsList {...props} />
      <Outlet />
    </>
  )
}

let root: Root
let container: HTMLElement
let router: ReturnType<typeof createTestRouter> | undefined

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
  jest.useFakeTimers({now: clockTime, doNotFake: ['setTimeout', 'clearTimeout']})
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
  destroyTestRouters()
  router = undefined
  container.remove()
})

interface RenderOptions {
  sections: Partial<InboxSections>
  selectedId?: string | null
  isWide?: boolean
  hasMoreThanCap?: boolean
  query?: string
  isFiltered?: boolean
  initialEntry?: string
}

const onClearFilters = jest.fn()

const renderList = async ({
  sections,
  selectedId = null,
  isWide = false,
  hasMoreThanCap = false,
  query = '',
  isFiltered = query !== '',
  initialEntry = '/notifications'
}: RenderOptions) => {
  listProps = {
    sections: {pinned: [], whatsNew: [], unread: [], read: [], readWhatsNew: [], ...sections},
    selectedId,
    isWide,
    hasMoreThanCap,
    query,
    isFiltered,
    onClearFilters
  }
  if (router) {
    await act(async () => {
      for (const notifyListProps of listPropsSubscribers) notifyListProps()
    })
  } else {
    const listRouter = createTestRouter({
      routes: {'/notifications': null, '/notifications/history': null},
      rootComponent: ListUnderTest,
      initialEntry
    })
    router = listRouter
    await act(async () => {
      root.render(<RouterProvider router={listRouter} />)
      await sleep(10)
    })
  }
  return Array.from(container.querySelectorAll<HTMLElement>('[data-row]'))
}

const getHeadings = () => Array.from(container.querySelectorAll('h2'))
const getHeadingTexts = () => getHeadings().map(({textContent}) => textContent)
const getLists = () => Array.from(container.querySelectorAll('ul'))

const unreadAndReadSections: Partial<InboxSections> = {
  unread: [makeInboxNotification('n1'), makeInboxNotification('n2')],
  read: [makeInboxNotification('n3', 'READ')]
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
      unread: [makeInboxNotification('n1')],
      read: [makeInboxNotification('n2', 'READ'), makeInboxNotification('n3', 'READ')]
    },
    selectedId: 'n2'
  })
  expect(rows.map((row) => row.dataset.selected)).toEqual(['false', 'true', 'false'])
})

test('marks no row when nothing is selected', async () => {
  const rows = await renderList({
    sections: {unread: [makeInboxNotification('n1')], read: [makeInboxNotification('n2', 'READ')]},
    selectedId: null
  })
  expect(rows.map((row) => row.dataset.selected)).toEqual(['false', 'false'])
})

test.each([true, false])('passes isWide=%s to every row as replace', async (isWide) => {
  const rows = await renderList({
    sections: {unread: [makeInboxNotification('n1')], read: [makeInboxNotification('n2', 'READ')]},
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
    sections: {unread: [makeInboxNotification('u1'), makeInboxNotification('h1', 'READ')], read: []}
  })
  expect(getHeadingTexts()).toEqual(['Unread · 1'])
  await renderList({sections: {unread: [makeInboxNotification('h1', 'READ')], read: []}})
  expect(getHeadingTexts()).toEqual(['Unread'])
})

test('leaves out a section with no rows', async () => {
  const readOnlyRows = await renderList({
    sections: {unread: [], read: [makeInboxNotification('r1', 'READ')]}
  })
  expect(getHeadingTexts()).toEqual(['Read · last 30 days'])
  expect(getLists()).toHaveLength(1)
  expect(readOnlyRows.map((row) => row.dataset.row)).toEqual(['r1'])
  const unreadOnlyRows = await renderList({
    sections: {unread: [makeInboxNotification('u1')], read: []}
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

const getOlderItemsLink = () =>
  Array.from(container.querySelectorAll('a')).find(
    ({textContent}) => textContent === 'Older items in History'
  )

test('offers Older items in History in the Read heading, to History with no params', async () => {
  await renderList({sections: unreadAndReadSections})
  const olderItemsLink = getOlderItemsLink()!
  expect(olderItemsLink.getAttribute('href')).toBe('/notifications/history')
  const [unreadHeading, readHeading] = getHeadings()
  expect(readHeading!.parentElement!.contains(olderItemsLink)).toBe(true)
  expect(unreadHeading!.parentElement!.contains(olderItemsLink)).toBe(false)
  expect(olderItemsLink.className.split(' ')).toEqual(
    expect.arrayContaining(['text-accent-strong', 'focus-visible:outline-accent-strong'])
  )
})

test('Older items in History opens History with the Inbox’s filters, without its search', async () => {
  await renderList({
    sections: unreadAndReadSections,
    initialEntry: '/notifications?q=maya&notification=n1&about=team&teamId=t1'
  })
  expect(getOlderItemsLink()!.getAttribute('href')).toBe(
    '/notifications/history?about=team&teamId=t1'
  )
  await act(async () => {
    getOlderItemsLink()!.click()
    await sleep(10)
  })
  expect(router!.state.location.pathname).toBe('/notifications/history')
  expect(router!.state.location.search).toEqual({about: 'team', teamId: 't1'})
})

test('the cap line’s History link carries the Inbox’s filters too', async () => {
  await renderList({
    sections: unreadAndReadSections,
    hasMoreThanCap: true,
    initialEntry: '/notifications?q=maya&about=organization&orgId=o1'
  })
  const capHistoryLink = Array.from(container.querySelectorAll('a')).find(
    ({textContent}) => textContent === 'History'
  )!
  expect(capHistoryLink.getAttribute('href')).toBe(
    '/notifications/history?about=organization&orgId=o1'
  )
})

test('offers Older items in History only with a Read section', async () => {
  await renderList({sections: {unread: [makeInboxNotification('u1')], read: []}})
  expect(getOlderItemsLink()).toBeUndefined()
  await renderList({sections: {unread: [], read: [makeInboxNotification('r1', 'READ')]}})
  expect(getOlderItemsLink()).toBeDefined()
})

test('says the list stops at the newest 500, with History as a link', async () => {
  await renderList({sections: unreadAndReadSections, hasMoreThanCap: true})
  const capParagraph = Array.from(container.querySelectorAll('p')).find(
    ({textContent}) => textContent === capLine
  )
  expect(capParagraph).toBeDefined()
  expect(getLists()[1]!.compareDocumentPosition(capParagraph!)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING
  )
  const historyLink = capParagraph!.querySelector('a')!
  expect(historyLink.textContent).toBe('History')
  expect(historyLink.getAttribute('href')).toBe('/notifications/history')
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
    sections: {unread: [makeInboxNotification('n2')], read: [makeInboxNotification('n3', 'READ')]},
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
  expect(container.textContent).toBe('0 resultsNothing in Inbox matchesClear search and filters')
  expect(getResultsStatus().textContent).toBe('0 results')
})

test('announces the count when only a scope is on', async () => {
  await renderList({sections: unreadAndReadSections, isFiltered: true})
  expect(getResultsStatus().textContent).toBe('3 results')
  expect(getResultsStatus().compareDocumentPosition(getHeadings()[0]!)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING
  )
})

test('no no-match state while a search has results', async () => {
  await renderList({sections: unreadAndReadSections, query: 'Ana'})
  expect(container.textContent).not.toContain('Nothing in Inbox matches')
  expect(container.querySelector('button')).toBeNull()
})

test('hands each row its burst', async () => {
  const designAndOps = {
    notificationIds: ['k1', 'k2'],
    unreadIds: ['k2'],
    teamNames: ['Design', 'Ops']
  }
  const rows = await renderList({
    sections: {
      unread: [makeInboxNotification('k1', 'UNREAD', {burst: designAndOps})],
      read: [makeInboxNotification('n3', 'READ')]
    }
  })
  expect(rows.map((row) => row.dataset.burst)).toEqual(['k1 k2', ''])
})

const getRowIds = (rows: readonly HTMLElement[]) => rows.map((row) => row.dataset.row)

const mergedReadSections: Partial<InboxSections> = {
  whatsNew: [makeInboxWhatsNewEntry('WhatsNew:unreadEntry')],
  unread: [makeInboxNotification('u1', 'UNREAD', {createdAt: '2026-12-08T11:00:00'})],
  read: [
    makeInboxNotification('r1', 'READ', {createdAt: '2026-12-08T10:00:00'}),
    makeInboxNotification('r2', 'READ', {createdAt: '2026-12-02T10:00:00'})
  ],
  readWhatsNew: [
    makeInboxWhatsNewEntry('WhatsNew:readEntry', 'READ', {createdAt: '2026-12-05T10:00:00'})
  ]
}

test('What’s new cards come before Unread', async () => {
  const rows = await renderList({
    sections: {
      ...unreadAndReadSections,
      whatsNew: [
        makeInboxWhatsNewEntry('WhatsNew:unreadEntry'),
        makeInboxWhatsNewEntry('WhatsNew:heldEntry', 'READ')
      ]
    },
    selectedId: 'WhatsNew:heldEntry',
    isWide: true
  })
  expect(getRowIds(rows)).toEqual(['WhatsNew:unreadEntry', 'WhatsNew:heldEntry', 'n1', 'n2', 'n3'])
  const [unreadCard, heldCard] = rows
  expect([unreadCard, heldCard].map((card) => card!.dataset.kind)).toEqual(['card', 'card'])
  expect([unreadCard, heldCard].map((card) => card!.dataset.heldRead)).toEqual(['false', 'true'])
  expect([unreadCard, heldCard].map((card) => card!.dataset.selected)).toEqual(['false', 'true'])
  expect(heldCard!.dataset.replace).toBe('true')
  expect(getHeadingTexts()).toEqual(['Unread · 2', 'Read · last 30 days'])
  expect(heldCard!.compareDocumentPosition(getHeadings()[0]!)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING
  )
})

test('a read entry sits in Read by its date', async () => {
  const rows = await renderList({sections: mergedReadSections, selectedId: 'WhatsNew:readEntry'})
  const readList = getLists().at(-1)!
  const readRows = rows.filter((row) => readList.contains(row))
  expect(getRowIds(readRows)).toEqual(['r1', 'WhatsNew:readEntry', 'r2'])
  expect(readRows.map((row) => row.dataset.kind)).toEqual([undefined, 'entryRow', undefined])
  expect(readRows.map((row) => row.dataset.selected)).toEqual(['false', 'true', 'false'])
  expect(readRows.every((row) => row.parentElement!.tagName === 'LI')).toBe(true)
})

test('the rows appear in the J/K order', async () => {
  const rows = await renderList({sections: mergedReadSections})
  expect(getRowIds(rows)).toEqual(
    getInboxRowIds({
      pinned: [],
      whatsNew: [],
      unread: [],
      read: [],
      readWhatsNew: [],
      ...mergedReadSections
    })
  )
})

test('an Inbox with only an entry is not empty', async () => {
  const cardRows = await renderList({
    sections: {whatsNew: [makeInboxWhatsNewEntry('WhatsNew:unreadEntry')]}
  })
  expect(getRowIds(cardRows)).toEqual(['WhatsNew:unreadEntry'])
  expect(container.textContent).not.toContain('Nothing here yet')
  const readEntryRows = await renderList({
    sections: {readWhatsNew: [makeInboxWhatsNewEntry('WhatsNew:readEntry', 'READ')]}
  })
  expect(getRowIds(readEntryRows)).toEqual(['WhatsNew:readEntry'])
  expect(getHeadingTexts()).toEqual(['Read · last 30 days'])
  expect(container.textContent).not.toContain('Nothing here yet')
})

test('the results label counts a matching entry', async () => {
  await renderList({
    sections: {
      whatsNew: [makeInboxWhatsNewEntry('WhatsNew:unreadEntry')],
      read: [makeInboxNotification('n3', 'READ')],
      readWhatsNew: [makeInboxWhatsNewEntry('WhatsNew:readEntry', 'READ')]
    },
    query: 'Embed'
  })
  expect(getResultsStatus().textContent).toBe('3 results for “Embed”')
  expect(container.textContent).not.toContain('Nothing in Inbox matches')
})

describe('support conversations', () => {
  const pinnedSections: Partial<InboxSections> = {
    ...unreadAndReadSections,
    pinned: [
      makeInboxSupportThread('supportThread:open', {unreadCount: 2}),
      makeInboxSupportThread('supportThread:seen')
    ],
    whatsNew: [makeInboxWhatsNewEntry('WhatsNew:unreadEntry')]
  }

  test('Pinned comes first, then the What’s new cards, Unread and Read, in J/K order', async () => {
    const rows = await renderList({
      sections: pinnedSections,
      selectedId: 'supportThread:seen',
      isWide: true
    })
    expect(getRowIds(rows)).toEqual([
      'supportThread:open',
      'supportThread:seen',
      'WhatsNew:unreadEntry',
      'n1',
      'n2',
      'n3'
    ])
    expect(getRowIds(rows)).toEqual(
      getInboxRowIds({
        pinned: [],
        whatsNew: [],
        readWhatsNew: [],
        unread: [],
        read: [],
        ...pinnedSections
      })
    )
    expect(getHeadingTexts()).toEqual(['Pinned', 'Unread · 2', 'Read · last 30 days'])
    const [pinnedHeading] = getHeadings()
    expect(getLists()[0]!.getAttribute('aria-labelledby')).toBe(pinnedHeading!.id)
    expect(rows.slice(0, 2).map((row) => row.dataset.kind)).toEqual([
      'supportThread',
      'supportThread'
    ])
    expect(rows.slice(0, 2).map((row) => row.dataset.selected)).toEqual(['false', 'true'])
    expect(rows.slice(0, 2).map((row) => row.dataset.replace)).toEqual(['true', 'true'])
  })

  test('an Inbox with only a conversation is not empty, and the results label counts it', async () => {
    const rows = await renderList({
      sections: {pinned: [makeInboxSupportThread('supportThread:open')]},
      query: 'trial'
    })
    expect(getRowIds(rows)).toEqual(['supportThread:open'])
    expect(container.textContent).not.toContain('Nothing in Inbox matches')
    expect(getResultsStatus().textContent).toBe('1 result for “trial”')
  })
})
