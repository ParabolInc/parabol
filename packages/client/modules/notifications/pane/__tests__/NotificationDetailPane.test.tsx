import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {PreloadedQuery} from 'react-relay'
import type {NotificationDetailPaneQuery} from '../../../../__generated__/NotificationDetailPaneQuery.graphql'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import NotificationDetailPane from '../NotificationDetailPane'
import {READ_DWELL_MS} from '../useMarkReadAfterDwell'

const mockExecute = jest.fn()
interface PaneNotification {
  id: string
  status: string
  type: string
}

let mockData: {viewer: {notification: PaneNotification | null}}

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  usePreloadedQuery: () => mockData
}))
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [(...args: unknown[]) => mockExecute(...args), false]
}))
jest.mock('../NotificationDetailPicker', () => ({
  __esModule: true,
  default: () => <h2>The picked pane</h2>
}))

const queryRef = {} as PreloadedQuery<NotificationDetailPaneQuery>

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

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

const renderPane = (notification: PaneNotification | null, footer?: string) => {
  mockData = {viewer: {notification}}
  act(() => root.render(<NotificationDetailPane queryRef={queryRef} footer={footer} />))
}

test("shows the not-found line when the notification can't be read", () => {
  renderPane(null)
  expect(container.textContent).toBe('That notification was not found.')
  act(() => {
    jest.advanceTimersByTime(READ_DWELL_MS * 10)
  })
  expect(mockExecute).not.toHaveBeenCalled()
})

test("shows the not-found line for a type the page can't show, and marks nothing", () => {
  renderPane({id: 'n1', status: 'UNREAD', type: 'MENTIONED'})
  expect(container.textContent).toBe('That notification was not found.')
  expect(container.querySelector('h2')).toBeNull()
  act(() => {
    jest.advanceTimersByTime(READ_DWELL_MS * 10)
  })
  expect(mockExecute).not.toHaveBeenCalled()
})

test.each([
  {shown: 'nothing', notification: null},
  {shown: 'an unshown type', notification: {id: 'n1', status: 'READ', type: 'MENTIONED'}}
])('centres the not-found line in the pane column when it finds $shown', ({notification}) => {
  renderPane(notification)
  const frame = container.firstElementChild!
  expect(frame.classList.contains('my-auto')).toBe(true)
  expect(frame.classList.contains('mx-auto')).toBe(true)
  expect(frame.firstElementChild!.className).toBe(
    'flex h-full items-center justify-center p-6 text-center text-fg-secondary'
  )
})

test('keeps the shown pane at the top of the pane column', () => {
  renderPane({id: 'n1', status: 'READ', type: 'DISCUSSION_MENTIONED'})
  expect(container.firstElementChild!.classList.contains('my-auto')).toBe(false)
})

test('shows the picked pane for the notification', () => {
  renderPane({id: 'n1', status: 'READ', type: 'DISCUSSION_MENTIONED'})
  expect(container.querySelector('h2')!.textContent).toBe('The picked pane')
  expect(container.textContent).not.toContain('not found')
})

test('marks the shown notification read after the dwell', () => {
  renderPane({id: 'n1', status: 'UNREAD', type: 'DISCUSSION_MENTIONED'})
  act(() => {
    jest.advanceTimersByTime(READ_DWELL_MS - 1)
  })
  expect(mockExecute).not.toHaveBeenCalled()
  act(() => {
    jest.advanceTimersByTime(1)
  })
  expect(mockExecute).toHaveBeenCalledWith({variables: {notificationId: 'n1', status: 'READ'}})
})

test('draws the footer after the content', () => {
  renderPane({id: 'n1', status: 'READ', type: 'DISCUSSION_MENTIONED'}, 'Press J and K')
  const content = container.querySelector('h2')!
  expect(container.textContent).toBe('The picked panePress J and K')
  expect(content.nextSibling!.textContent).toBe('Press J and K')
})

test('draws the footer after the not-found line', () => {
  renderPane(null, 'Press J and K')
  expect(container.textContent).toBe('That notification was not found.Press J and K')
})
