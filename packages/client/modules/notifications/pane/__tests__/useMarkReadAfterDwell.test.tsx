import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {NotificationStatusEnum} from '../../../../__generated__/useSetNotificationStatusMutation.graphql'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import type {NotificationBurst} from '../../groupNotificationBursts'
import useMarkReadAfterDwell, {READ_DWELL_MS} from '../useMarkReadAfterDwell'

const mockExecute = jest.fn()

jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [(...args: unknown[]) => mockExecute(...args), false]
}))

interface Props {
  notification: {id: string; status: NotificationStatusEnum} | null
  burst?: NotificationBurst | null
}

const Probe = ({notification, burst}: Props) => {
  useMarkReadAfterDwell(notification, burst)
  return null
}

const unreadNotification = {id: 'n1', status: 'UNREAD'} as const

let root: Root
let container: HTMLElement
let pageVisibility: DocumentVisibilityState

const render = (notification: Props['notification'], burst?: NotificationBurst | null) => {
  act(() => root.render(<Probe notification={notification} burst={burst} />))
}

const advance = (ms: number) => {
  act(() => {
    jest.advanceTimersByTime(ms)
  })
}

const setPageVisibility = (visibility: DocumentVisibilityState) => {
  pageVisibility = visibility
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

beforeAll(() => {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => pageVisibility
  })
})

afterAll(async () => {
  Reflect.deleteProperty(document, 'visibilityState')
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  jest.useFakeTimers()
  mockExecute.mockClear()
  pageVisibility = 'visible'
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  jest.useRealTimers()
})

test('marks the notification read once it has stayed selected 300 ms', () => {
  render(unreadNotification)
  advance(READ_DWELL_MS - 1)
  expect(mockExecute).not.toHaveBeenCalled()
  advance(1)
  expect(mockExecute).toHaveBeenCalledTimes(1)
  expect(mockExecute).toHaveBeenCalledWith({variables: {notificationId: 'n1', status: 'READ'}})
})

test('marks nothing when the selection moves on sooner', () => {
  render(unreadNotification)
  advance(200)
  act(() => root.unmount())
  advance(1000)
  expect(mockExecute).not.toHaveBeenCalled()
})

test.each(['READ', 'CLICKED'] as const)('leaves a %s notification alone', (status) => {
  render({id: 'n1', status})
  advance(1000)
  expect(mockExecute).not.toHaveBeenCalled()
})

test('leaves the page alone when no notification is shown', () => {
  render(null)
  advance(1000)
  expect(mockExecute).not.toHaveBeenCalled()
})

test('keeps its timer when the page renders again before the dwell ends', () => {
  render(unreadNotification)
  advance(200)
  render({...unreadNotification})
  advance(99)
  expect(mockExecute).not.toHaveBeenCalled()
  advance(1)
  expect(mockExecute).toHaveBeenCalledTimes(1)
})

test('restarts the dwell when the selection moves to another notification', () => {
  render(unreadNotification)
  advance(200)
  render({id: 'n2', status: 'UNREAD'})
  advance(299)
  expect(mockExecute).not.toHaveBeenCalled()
  advance(1)
  expect(mockExecute).toHaveBeenCalledTimes(1)
  expect(mockExecute).toHaveBeenCalledWith({variables: {notificationId: 'n2', status: 'READ'}})
})

test('marks nothing when the notification is marked clicked during the dwell', () => {
  render(unreadNotification)
  advance(200)
  render({id: 'n1', status: 'CLICKED'})
  advance(1000)
  expect(mockExecute).not.toHaveBeenCalled()
})

test('marks once, and leaves a failed mark that Relay rolls back to UNREAD alone', () => {
  render(unreadNotification)
  advance(READ_DWELL_MS)
  expect(mockExecute).toHaveBeenCalledTimes(1)
  render({id: 'n1', status: 'READ'})
  render({id: 'n1', status: 'UNREAD'})
  advance(READ_DWELL_MS * 10)
  expect(mockExecute).toHaveBeenCalledTimes(1)
})

test('waits while the page is hidden and starts the dwell once it is visible', () => {
  setPageVisibility('hidden')
  render(unreadNotification)
  advance(READ_DWELL_MS * 10)
  expect(mockExecute).not.toHaveBeenCalled()
  setPageVisibility('visible')
  advance(READ_DWELL_MS - 1)
  expect(mockExecute).not.toHaveBeenCalled()
  advance(1)
  expect(mockExecute).toHaveBeenCalledTimes(1)
  expect(mockExecute).toHaveBeenCalledWith({variables: {notificationId: 'n1', status: 'READ'}})
})

test('a page hidden during the dwell marks nothing until it has been visible a full dwell', () => {
  render(unreadNotification)
  advance(200)
  setPageVisibility('hidden')
  advance(READ_DWELL_MS * 10)
  expect(mockExecute).not.toHaveBeenCalled()
  setPageVisibility('visible')
  advance(READ_DWELL_MS - 1)
  expect(mockExecute).not.toHaveBeenCalled()
  advance(1)
  expect(mockExecute).toHaveBeenCalledTimes(1)
})

const readLead = {id: 'k1', status: 'READ'} as const
const makeBurst = (notificationIds: readonly string[], unreadIds: readonly string[]) => ({
  notificationIds,
  unreadIds,
  teamNames: notificationIds.map((id) => `Team ${id}`)
})

test('marks every unread notification in a burst once it has stayed selected 300 ms', () => {
  render(readLead, makeBurst(['k1', 'k2', 'k3'], ['k2', 'k3']))
  advance(READ_DWELL_MS - 1)
  expect(mockExecute).not.toHaveBeenCalled()
  advance(1)
  expect(mockExecute).toHaveBeenCalledTimes(1)
  expect(mockExecute).toHaveBeenCalledWith({
    variables: {notificationIds: ['k2', 'k3'], status: 'READ'}
  })
})

test('marks nothing when every notification in the burst is read', () => {
  render(readLead, makeBurst(['k1', 'k2', 'k3'], []))
  advance(READ_DWELL_MS * 10)
  expect(mockExecute).not.toHaveBeenCalled()
})

test('marks a burst once', () => {
  render(readLead, makeBurst(['k1', 'k2'], ['k2']))
  advance(READ_DWELL_MS)
  render(readLead, makeBurst(['k1', 'k2'], ['k2']))
  advance(READ_DWELL_MS * 10)
  render(readLead, makeBurst(['k1', 'k2'], []))
  render(readLead, makeBurst(['k1', 'k2'], ['k2']))
  advance(READ_DWELL_MS * 10)
  expect(mockExecute).toHaveBeenCalledTimes(1)
})

test('keeps its timer when the burst is rebuilt with the same unread notifications', () => {
  render(readLead, makeBurst(['k1', 'k2'], ['k2']))
  advance(200)
  render(readLead, makeBurst(['k1', 'k2'], ['k2']))
  advance(99)
  expect(mockExecute).not.toHaveBeenCalled()
  advance(1)
  expect(mockExecute).toHaveBeenCalledTimes(1)
})

test('marks a removal that joins the open burst, once', () => {
  render(readLead, makeBurst(['k1', 'k2', 'k3'], ['k2', 'k3']))
  advance(READ_DWELL_MS)
  render(readLead, makeBurst(['k0', 'k1', 'k2', 'k3'], ['k0', 'k2', 'k3']))
  advance(READ_DWELL_MS - 1)
  expect(mockExecute).toHaveBeenCalledTimes(1)
  advance(1)
  expect(mockExecute).toHaveBeenCalledTimes(2)
  expect(mockExecute).toHaveBeenLastCalledWith({
    variables: {notificationIds: ['k0'], status: 'READ'}
  })
  render(readLead, makeBurst(['k0', 'k1', 'k2', 'k3'], ['k0']))
  advance(READ_DWELL_MS * 10)
  expect(mockExecute).toHaveBeenCalledTimes(2)
})

test('marks nothing in a burst when no notification is shown', () => {
  render(null, makeBurst(['k1', 'k2'], ['k1', 'k2']))
  advance(READ_DWELL_MS * 10)
  expect(mockExecute).not.toHaveBeenCalled()
})
