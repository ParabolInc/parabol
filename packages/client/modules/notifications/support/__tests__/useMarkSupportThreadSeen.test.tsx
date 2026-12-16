import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {READ_DWELL_MS} from '../../pane/useVisibleDwell'
import useMarkSupportThreadSeen from '../useMarkSupportThreadSeen'

const mockCommitMarkSeen = jest.fn()
const mockAtmosphere: {authObj: {rol: 'impersonate' | null}} = {authObj: {rol: null}}

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual('../../../../__generated__/useSetSupportThreadSeenMutation.graphql').default
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useMutation: () => [(...args: unknown[]) => mockCommitMarkSeen(...args), false]
}))
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => mockAtmosphere
}))

interface SeenState {
  id: string
  unreadCount: number
  newestOtherMessageId: string | null
}

const SeenProbe = ({thread}: {thread: SeenState}) => {
  useMarkSupportThreadSeen(thread)
  return null
}

const threadWithUnreadReply = {
  id: 'supportThread:open',
  unreadCount: 1,
  newestOtherMessageId: 'supportMessage:m2'
}

let root: Root
let container: HTMLElement
let pageVisibility: DocumentVisibilityState

const render = (thread: SeenState) => {
  act(() => root.render(<SeenProbe thread={thread} />))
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

const markedMessageIds = () =>
  mockCommitMarkSeen.mock.calls.map(([{variables}]) => variables.messageId)

beforeAll(() => {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => pageVisibility
  })
})

afterAll(() => {
  Reflect.deleteProperty(document, 'visibilityState')
})

beforeEach(() => {
  jest.useFakeTimers()
  mockCommitMarkSeen.mockClear()
  mockAtmosphere.authObj.rol = null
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

test('marks the newest staff message seen after 300 ms', () => {
  render(threadWithUnreadReply)
  advance(READ_DWELL_MS - 1)
  expect(mockCommitMarkSeen).not.toHaveBeenCalled()
  advance(1)
  expect(mockCommitMarkSeen).toHaveBeenCalledTimes(1)
  expect(mockCommitMarkSeen.mock.calls[0][0].variables).toEqual({
    threadId: 'supportThread:open',
    messageId: 'supportMessage:m2'
  })
})

test('not while hidden', () => {
  setPageVisibility('hidden')
  render(threadWithUnreadReply)
  advance(READ_DWELL_MS * 10)
  expect(mockCommitMarkSeen).not.toHaveBeenCalled()
  setPageVisibility('visible')
  advance(READ_DWELL_MS)
  expect(markedMessageIds()).toEqual(['supportMessage:m2'])
})

test('not when nothing is unread', () => {
  render({...threadWithUnreadReply, unreadCount: 0})
  render({...threadWithUnreadReply, unreadCount: 2, newestOtherMessageId: null})
  advance(READ_DWELL_MS * 10)
  expect(mockCommitMarkSeen).not.toHaveBeenCalled()
})

test('once per message', () => {
  render(threadWithUnreadReply)
  advance(READ_DWELL_MS)
  render({...threadWithUnreadReply})
  advance(READ_DWELL_MS * 10)
  render({...threadWithUnreadReply, unreadCount: 0})
  render(threadWithUnreadReply)
  advance(READ_DWELL_MS * 10)
  expect(markedMessageIds()).toEqual(['supportMessage:m2'])
  render({...threadWithUnreadReply, newestOtherMessageId: 'supportMessage:m3'})
  advance(READ_DWELL_MS)
  expect(markedMessageIds()).toEqual(['supportMessage:m2', 'supportMessage:m3'])
})

test('not while impersonating', () => {
  mockAtmosphere.authObj.rol = 'impersonate'
  render(threadWithUnreadReply)
  advance(READ_DWELL_MS * 10)
  expect(mockCommitMarkSeen).not.toHaveBeenCalled()
})
