import '../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act, useReducer} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {NotificationListRow_notification$key} from '../../../__generated__/NotificationListRow_notification.graphql'
import type {
  NotificationStatusEnum,
  useInboxNotifications_viewer$key
} from '../../../__generated__/useInboxNotifications_viewer.graphql'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../utils/sleep'
import useInbox, {type InboxView} from '../useInbox'
import type {InboxNotification} from '../useInboxNotifications'

const makeNotification = (
  id: string,
  status: NotificationStatusEnum,
  searchText: string
): InboxNotification => ({
  id,
  status,
  searchText,
  notificationRef: {id} as unknown as NotificationListRow_notification$key
})

const mockNotifications = [
  makeNotification('n1', 'READ', 'Maya Lopez'),
  makeNotification('n2', 'UNREAD', 'Ana Ruiz'),
  makeNotification('n3', 'UNREAD', 'Maya Chen')
]

jest.mock('../useInboxNotifications', () => ({
  __esModule: true,
  default: () => ({
    notifications: mockNotifications,
    unreadNotificationCount: 2,
    viewerTeamIds: new Set(),
    leftTeamNotificationIds: new Set(),
    hasMoreThanCap: false,
    newestLoadedCreatedAt: null
  })
}))

const viewerRef = {} as useInboxNotifications_viewer$key
const inboxViews: InboxView[] = []
let rerenderProbe = () => {}

const InboxProbe = () => {
  const [, rerender] = useReducer((renderCount: number) => renderCount + 1, 0)
  rerenderProbe = rerender
  inboxViews.push(useInbox(viewerRef, null))
  return null
}

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  inboxViews.length = 0
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

const readInbox = async (initialEntry: string) => {
  const router = createTestRouter({routes: {'/notifications': <InboxProbe />}, initialEntry})
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return inboxViews.at(-1)!
}

const getIds = (notifications: readonly InboxNotification[]) => notifications.map(({id}) => id)

test('sections and rows come from the matching rows, and unread is over every row', async () => {
  const inboxView = await readInbox('/notifications?q=lopez')
  expect(inboxView.filters).toEqual({query: 'lopez'})
  expect(inboxView.isFiltered).toBe(true)
  expect(getIds(inboxView.sections.unread)).toEqual([])
  expect(getIds(inboxView.sections.read)).toEqual(['n1'])
  expect(getIds(inboxView.displayedNotifications)).toEqual(['n1'])
  expect(inboxView.hasUnread).toBe(true)
})

test('a render with the same search keeps the same filters and rows', async () => {
  const firstView = await readInbox('/notifications?q=maya')
  expect(getIds(firstView.displayedNotifications)).toEqual(['n3', 'n1'])
  await act(async () => rerenderProbe())
  const secondView = inboxViews.at(-1)!
  expect(secondView).not.toBe(firstView)
  expect(secondView.filters).toBe(firstView.filters)
  expect(secondView.displayedNotifications).toBe(firstView.displayedNotifications)
})
