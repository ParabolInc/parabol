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
let heldUnread: ReturnType<typeof useHeldUnreadIds>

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
  heldUnread = useHeldUnreadIds(notifications)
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

const releaseHeldUnreadIds = async () => {
  await act(async () => heldUnread.releaseHeldUnreadIds())
}

test('holds a notification that was unread when the page saw it', async () => {
  await renderRows([makeNotification('n1', 'UNREAD')])
  await renderRows([makeNotification('n1', 'READ')])
  expect(heldUnread.heldUnreadIds.has('n1')).toBe(true)
})

test('does not hold one that was already read', async () => {
  await renderRows([makeNotification('n1', 'READ')])
  expect(heldUnread.heldUnreadIds.has('n1')).toBe(false)
})

test('releasing lets go of every held notification that is read now', async () => {
  await renderRows([makeNotification('n1', 'UNREAD'), makeNotification('n2', 'UNREAD')])
  await renderRows([makeNotification('n1', 'READ'), makeNotification('n2', 'UNREAD')])
  expect(heldUnread.heldUnreadIds.has('n1')).toBe(true)
  await releaseHeldUnreadIds()
  expect(heldUnread.heldUnreadIds.has('n1')).toBe(false)
  expect(heldUnread.heldUnreadIds.has('n2')).toBe(true)
})

test('releasing in the same update as the rows turn read lets them go', async () => {
  await renderRows([makeNotification('n1', 'UNREAD')])
  await act(async () => {
    heldUnread.releaseHeldUnreadIds()
    showRows([makeNotification('n1', 'READ')])
  })
  expect(heldUnread.heldUnreadIds.has('n1')).toBe(false)
})

test('releasing before the rows turn read still lets them go once they do', async () => {
  await renderRows([makeNotification('n1', 'UNREAD'), makeNotification('n2', 'UNREAD')])
  await releaseHeldUnreadIds()
  expect(heldUnread.heldUnreadIds.has('n1')).toBe(true)
  await renderRows([makeNotification('n1', 'READ'), makeNotification('n2', 'UNREAD')])
  expect(heldUnread.heldUnreadIds.has('n1')).toBe(false)
  expect(heldUnread.heldUnreadIds.has('n2')).toBe(true)
})

test('a notification read after the release is held again', async () => {
  await renderRows([makeNotification('n1', 'UNREAD'), makeNotification('n2', 'UNREAD')])
  await act(async () => {
    heldUnread.releaseHeldUnreadIds()
    showRows([makeNotification('n1', 'READ'), makeNotification('n2', 'UNREAD')])
  })
  await renderRows([makeNotification('n1', 'READ'), makeNotification('n2', 'READ')])
  expect(heldUnread.heldUnreadIds.has('n1')).toBe(false)
  expect(heldUnread.heldUnreadIds.has('n2')).toBe(true)
})
