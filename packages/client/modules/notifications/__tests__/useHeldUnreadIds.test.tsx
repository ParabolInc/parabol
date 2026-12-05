import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {NotificationListRow_notification$key} from '../../../__generated__/NotificationListRow_notification.graphql'
import type {NotificationStatusEnum} from '../../../__generated__/useInboxNotifications_viewer.graphql'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import useHeldUnreadIds from '../useHeldUnreadIds'
import type {InboxNotification} from '../useInboxNotifications'

let root: Root
let container: HTMLElement
let heldUnreadState: ReturnType<typeof useHeldUnreadIds>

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

const HeldUnreadProbe = ({
  notifications,
  selectedId
}: {
  notifications: readonly InboxNotification[]
  selectedId: string | null
}) => {
  heldUnreadState = useHeldUnreadIds(notifications, selectedId)
  return null
}

const makeNotification = (id: string, status: NotificationStatusEnum): InboxNotification => ({
  id,
  status,
  searchText: '',
  notificationRef: {id} as unknown as NotificationListRow_notification$key
})

const showRows = (notifications: readonly InboxNotification[], selectedId: string | null) =>
  root.render(<HeldUnreadProbe notifications={notifications} selectedId={selectedId} />)

const renderRows = async (
  notifications: readonly InboxNotification[],
  selectedId: string | null = null
) => {
  await act(async () => showRows(notifications, selectedId))
}

const release = async (notificationIds: readonly string[]) => {
  await act(async () => heldUnreadState.releaseHeldUnreadIds(notificationIds))
}

const isHeld = (id: string) => heldUnreadState.heldUnreadIds.has(id)

const renderBothOpenedThenSecondRead = async () => {
  const bothUnread = [makeNotification('n1', 'UNREAD'), makeNotification('n2', 'UNREAD')]
  await renderRows(bothUnread, 'n1')
  await renderRows(bothUnread, 'n2')
  await renderRows([makeNotification('n1', 'UNREAD'), makeNotification('n2', 'READ')], 'n2')
  expect(isHeld('n2')).toBe(true)
}

test('holds a notification that was unread when the page opened it', async () => {
  await renderRows([makeNotification('n1', 'UNREAD')], 'n1')
  await renderRows([makeNotification('n1', 'READ')], 'n1')
  expect(isHeld('n1')).toBe(true)
})

test('an opened notification keeps its place after the page moves on and it is read', async () => {
  const bothUnread = [makeNotification('n1', 'UNREAD'), makeNotification('n2', 'UNREAD')]
  await renderRows(bothUnread, 'n1')
  await renderRows(bothUnread, 'n2')
  await renderRows([makeNotification('n1', 'READ'), makeNotification('n2', 'UNREAD')], 'n2')
  expect(isHeld('n1')).toBe(true)
})

test('does not hold one that was already read when the page opened it', async () => {
  await renderRows([makeNotification('n1', 'READ')], 'n1')
  expect(isHeld('n1')).toBe(false)
})

test('does not hold a notification read somewhere else', async () => {
  await renderRows([makeNotification('n1', 'UNREAD'), makeNotification('n2', 'UNREAD')], 'n1')
  await renderRows([makeNotification('n1', 'UNREAD'), makeNotification('n2', 'READ')], 'n1')
  expect(isHeld('n2')).toBe(false)
  expect(isHeld('n1')).toBe(true)
})

test('does not hold a notification read while nothing is open', async () => {
  await renderRows([makeNotification('n1', 'UNREAD')])
  await renderRows([makeNotification('n1', 'READ')])
  expect(isHeld('n1')).toBe(false)
})

test('released rows leave Unread once they are read, released before', async () => {
  await renderBothOpenedThenSecondRead()
  await release(['n1'])
  await renderRows([makeNotification('n1', 'READ'), makeNotification('n2', 'READ')], 'n2')
  expect(isHeld('n1')).toBe(false)
  expect(isHeld('n2')).toBe(true)
})

test('released rows leave Unread once they are read, released in the same update', async () => {
  await renderBothOpenedThenSecondRead()
  await act(async () => {
    heldUnreadState.releaseHeldUnreadIds(['n1'])
    showRows([makeNotification('n1', 'READ'), makeNotification('n2', 'READ')], 'n2')
  })
  expect(isHeld('n1')).toBe(false)
  expect(isHeld('n2')).toBe(true)
})

test('released rows leave Unread once they are read, released after', async () => {
  await renderBothOpenedThenSecondRead()
  await renderRows([makeNotification('n1', 'READ'), makeNotification('n2', 'READ')], 'n2')
  expect(isHeld('n1')).toBe(true)
  await release(['n1'])
  expect(isHeld('n1')).toBe(false)
  expect(isHeld('n2')).toBe(true)
})

test('a released row is not held again if it is open and renders unread for a moment', async () => {
  await renderRows([makeNotification('n1', 'UNREAD')], 'n1')
  await release(['n1'])
  await renderRows([makeNotification('n0', 'UNREAD'), makeNotification('n1', 'UNREAD')], 'n1')
  await renderRows([makeNotification('n0', 'UNREAD'), makeNotification('n1', 'UNREAD')], 'n0')
  await renderRows([makeNotification('n0', 'UNREAD'), makeNotification('n1', 'READ')], 'n0')
  expect(isHeld('n1')).toBe(false)
  expect(isHeld('n0')).toBe(true)
})

test('a row read after a release keeps its place', async () => {
  const bothUnread = [makeNotification('n1', 'UNREAD'), makeNotification('n2', 'UNREAD')]
  await renderRows(bothUnread, 'n1')
  await renderRows([makeNotification('n1', 'READ'), makeNotification('n2', 'UNREAD')], 'n2')
  await release(['n1'])
  await renderRows([makeNotification('n1', 'READ'), makeNotification('n2', 'READ')], 'n2')
  expect(isHeld('n1')).toBe(false)
  expect(isHeld('n2')).toBe(true)
})
