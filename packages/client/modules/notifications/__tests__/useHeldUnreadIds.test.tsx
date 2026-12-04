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

const HeldUnreadProbe = ({notifications}: {notifications: readonly InboxNotification[]}) => {
  heldUnreadState = useHeldUnreadIds(notifications)
  return null
}

const makeNotification = (id: string, status: NotificationStatusEnum): InboxNotification => ({
  id,
  status,
  notificationRef: {id} as unknown as NotificationListRow_notification$key
})

const showRows = (notifications: readonly InboxNotification[]) =>
  root.render(<HeldUnreadProbe notifications={notifications} />)

const renderRows = async (notifications: readonly InboxNotification[]) => {
  await act(async () => showRows(notifications))
}

const release = async (notificationIds: readonly string[]) => {
  await act(async () => heldUnreadState.releaseHeldUnreadIds(notificationIds))
}

const isHeld = (id: string) => heldUnreadState.heldUnreadIds.has(id)

const renderBothUnreadThenSecondRead = async () => {
  await renderRows([makeNotification('n1', 'UNREAD'), makeNotification('n2', 'UNREAD')])
  await renderRows([makeNotification('n1', 'UNREAD'), makeNotification('n2', 'READ')])
  expect(isHeld('n2')).toBe(true)
}

test('holds a notification that was unread when the page saw it', async () => {
  await renderRows([makeNotification('n1', 'UNREAD')])
  await renderRows([makeNotification('n1', 'READ')])
  expect(isHeld('n1')).toBe(true)
})

test('does not hold one that was already read', async () => {
  await renderRows([makeNotification('n1', 'READ')])
  expect(isHeld('n1')).toBe(false)
})

test('released rows leave Unread once they are read, released before', async () => {
  await renderBothUnreadThenSecondRead()
  await release(['n1'])
  await renderRows([makeNotification('n1', 'READ'), makeNotification('n2', 'READ')])
  expect(isHeld('n1')).toBe(false)
  expect(isHeld('n2')).toBe(true)
})

test('released rows leave Unread once they are read, released in the same update', async () => {
  await renderBothUnreadThenSecondRead()
  await act(async () => {
    heldUnreadState.releaseHeldUnreadIds(['n1'])
    showRows([makeNotification('n1', 'READ'), makeNotification('n2', 'READ')])
  })
  expect(isHeld('n1')).toBe(false)
  expect(isHeld('n2')).toBe(true)
})

test('released rows leave Unread once they are read, released after', async () => {
  await renderBothUnreadThenSecondRead()
  await renderRows([makeNotification('n1', 'READ'), makeNotification('n2', 'READ')])
  expect(isHeld('n1')).toBe(true)
  await release(['n1'])
  expect(isHeld('n1')).toBe(false)
  expect(isHeld('n2')).toBe(true)
})

test('a released row is not held again if it renders unread for a moment', async () => {
  await renderRows([makeNotification('n1', 'UNREAD')])
  await release(['n1'])
  await renderRows([makeNotification('n0', 'UNREAD'), makeNotification('n1', 'UNREAD')])
  await renderRows([makeNotification('n0', 'UNREAD'), makeNotification('n1', 'READ')])
  expect(isHeld('n1')).toBe(false)
  expect(isHeld('n0')).toBe(true)
})

test('a row read after a release keeps its place', async () => {
  await renderRows([makeNotification('n1', 'UNREAD'), makeNotification('n2', 'UNREAD')])
  await renderRows([makeNotification('n1', 'READ'), makeNotification('n2', 'UNREAD')])
  await release(['n1'])
  await renderRows([makeNotification('n1', 'READ'), makeNotification('n2', 'READ')])
  expect(isHeld('n1')).toBe(false)
  expect(isHeld('n2')).toBe(true)
})
