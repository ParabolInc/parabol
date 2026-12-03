import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {NotificationStatusEnum} from '../../../../__generated__/useSetNotificationStatusMutation.graphql'
import useMarkReadAfterDwell, {READ_DWELL_MS} from '../useMarkReadAfterDwell'

const mockExecute = jest.fn()

jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [(...args: unknown[]) => mockExecute(...args), false]
}))

interface Props {
  notification: {id: string; status: NotificationStatusEnum} | null
}

const Probe = ({notification}: Props) => {
  useMarkReadAfterDwell(notification)
  return null
}

const unreadNotification = {id: 'n1', status: 'UNREAD'} as const

let root: Root
let container: HTMLElement

const render = (notification: Props['notification']) => {
  act(() => root.render(<Probe notification={notification} />))
}

const advance = (ms: number) => {
  act(() => {
    jest.advanceTimersByTime(ms)
  })
}

beforeEach(() => {
  jest.useFakeTimers()
  mockExecute.mockClear()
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
