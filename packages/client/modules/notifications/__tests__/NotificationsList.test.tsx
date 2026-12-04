import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {NotificationListRow_notification$key} from '../../../__generated__/NotificationListRow_notification.graphql'
import useRefreshInterval from '../../../hooks/useRefreshInterval'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import {MIN} from '../../../utils/date/relativeDate'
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
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const makeNotification = (id: string): InboxNotification => ({
  id,
  status: 'UNREAD',
  notificationRef: {id} as unknown as NotificationListRow_notification$key
})

const renderList = async (
  notifications: InboxNotification[],
  selectedId: string | null = null,
  isWide = false
) => {
  await act(async () =>
    root.render(
      <NotificationsList notifications={notifications} selectedId={selectedId} isWide={isWide} />
    )
  )
  return Array.from(container.querySelectorAll<HTMLElement>('[data-row]'))
}

test('draws one row per notification, newest first, with one shared clock', async () => {
  const rows = await renderList([
    makeNotification('n1'),
    makeNotification('n2'),
    makeNotification('n3')
  ])
  expect(rows.map((row) => row.dataset.row)).toEqual(['n1', 'n2', 'n3'])
  expect(rows.map((row) => row.dataset.now)).toEqual(Array(3).fill(String(clockTime)))
  expect(useRefreshInterval).toHaveBeenCalledTimes(1)
  expect(useRefreshInterval).toHaveBeenCalledWith(MIN)
})

test('draws the rows as the items of one list', async () => {
  await renderList([makeNotification('n1'), makeNotification('n2')])
  const lists = container.querySelectorAll('ul')
  expect(lists).toHaveLength(1)
  const items = Array.from(lists[0]!.children)
  expect(items.map((item) => item.tagName)).toEqual(['LI', 'LI'])
  expect(items.map((item) => item.querySelectorAll('[data-row]').length)).toEqual([1, 1])
})

test('marks the selected row', async () => {
  const rows = await renderList(
    [makeNotification('n1'), makeNotification('n2'), makeNotification('n3')],
    'n2'
  )
  expect(rows.map((row) => row.dataset.selected)).toEqual(['false', 'true', 'false'])
})

test('marks no row when nothing is selected', async () => {
  const rows = await renderList([makeNotification('n1'), makeNotification('n2')], null)
  expect(rows.map((row) => row.dataset.selected)).toEqual(['false', 'false'])
})

test.each([true, false])('passes isWide=%s to every row as replace', async (isWide) => {
  const rows = await renderList([makeNotification('n1'), makeNotification('n2')], null, isWide)
  expect(rows.map((row) => row.dataset.replace)).toEqual([String(isWide), String(isWide)])
})

test('says the Inbox is empty', async () => {
  const rows = await renderList([])
  expect(rows).toEqual([])
  expect(container.textContent).toBe('Nothing here yet')
})
