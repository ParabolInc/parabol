import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {useInboxNotifications_viewer$key} from '../../../__generated__/useInboxNotifications_viewer.graphql'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import useInboxNotifications from '../useInboxNotifications'

let mockViewer: object

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: () => mockViewer
}))

let root: Root
let container: HTMLElement
let inbox: ReturnType<typeof useInboxNotifications>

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

const viewerRef = {} as useInboxNotifications_viewer$key

const InboxProbe = () => {
  inbox = useInboxNotifications(viewerRef)
  return null
}

const readInbox = async (viewer: object) => {
  mockViewer = viewer
  await act(async () => root.render(<InboxProbe />))
  return inbox
}

const toEdge = (node: object | null) => ({node})

test('drops edges with no node and types the page can’t show, keeping order', async () => {
  const taskInvolves = {id: 'n1', status: 'UNREAD', type: 'TASK_INVOLVES'}
  const mentioned = {id: 'n2', status: 'UNREAD', type: 'MENTIONED'}
  const kickedOut = {id: 'n3', status: 'READ', type: 'KICKED_OUT'}
  const {notifications, unreadNotificationCount} = await readInbox({
    unreadNotificationCount: 7,
    notificationList: {edges: [taskInvolves, null, mentioned, kickedOut].map(toEdge)}
  })
  expect(notifications.map(({id}) => id)).toEqual(['n1', 'n3'])
  expect(notifications.map(({status}) => status)).toEqual(['UNREAD', 'READ'])
  expect(notifications.map(({notificationRef}) => notificationRef)).toEqual([
    taskInvolves,
    kickedOut
  ])
  expect(unreadNotificationCount).toBe(7)
})

test('keeps the same notifications list across a render with the same data', async () => {
  const viewer = {
    unreadNotificationCount: 1,
    notificationList: {edges: [toEdge({id: 'n1', status: 'UNREAD', type: 'TASK_INVOLVES'})]}
  }
  const {notifications: firstNotifications} = await readInbox(viewer)
  const {notifications: secondNotifications} = await readInbox(viewer)
  expect(secondNotifications).toBe(firstNotifications)
  const {notifications: changedNotifications} = await readInbox({
    ...viewer,
    notificationList: {edges: [...viewer.notificationList.edges]}
  })
  expect(changedNotifications).not.toBe(firstNotifications)
  expect(changedNotifications).toEqual(firstNotifications)
})

test('an Inbox with no edges gives no notifications', async () => {
  const {notifications, unreadNotificationCount} = await readInbox({
    unreadNotificationCount: 0,
    notificationList: {edges: []}
  })
  expect(notifications).toEqual([])
  expect(unreadNotificationCount).toBe(0)
})
