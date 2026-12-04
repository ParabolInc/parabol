import {commitMutation as commitMutationReal} from 'react-relay'
import type {AuthToken} from '../types/AuthToken'

const mockSockets: MockWebSocket[] = []

class MockWebSocket {
  static CONNECTING = 0
  static OPEN = 1
  static CLOSING = 2
  static CLOSED = 3
  readyState = MockWebSocket.CONNECTING
  onopen: (() => void) | null = null
  onmessage: ((event: {data: string}) => void) | null = null
  onerror: ((event: unknown) => void) | null = null
  onclose: ((event: unknown) => void) | null = null
  constructor() {
    mockSockets.push(this)
  }
  send() {}
  close() {}
  acknowledge() {
    this.readyState = MockWebSocket.OPEN
    this.onopen?.()
    this.onmessage?.({data: JSON.stringify({type: 'connection_ack', payload: {version: '1.0.0'}})})
  }
  closeAsForbidden() {
    this.readyState = MockWebSocket.CLOSED
    this.onclose?.({code: 4403, reason: 'Session invalidated', wasClean: true})
  }
}

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  commitMutation: jest.fn(() => ({dispose: () => {}}))
}))
jest.mock('graphql-ws', () => {
  const graphqlWs = jest.requireActual('graphql-ws')
  return {
    ...graphqlWs,
    createClient: (options: object) =>
      graphqlWs.createClient({...options, webSocketImpl: MockWebSocket})
  }
})

const commitMutation = jest.mocked(commitMutationReal)

beforeEach(() => {
  commitMutation.mockClear()
  mockSockets.length = 0
  jest.useFakeTimers()
  Object.assign(globalThis, {__APP_VERSION__: '1.0.0'})
  Object.defineProperty(globalThis, 'window', {
    value: {
      location: {protocol: 'https:', host: 'example.test', href: ''},
      setTimeout,
      clearTimeout,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn()
    },
    configurable: true
  })
  Object.defineProperty(globalThis, 'document', {
    value: {
      cookie: '',
      visibilityState: 'visible',
      addEventListener: jest.fn(),
      removeEventListener: jest.fn()
    },
    configurable: true
  })
})
afterEach(() => {
  jest.useRealTimers()
})

test('a session the server ends signs out once, though its socket closes and would reconnect', async () => {
  const {default: Atmosphere} = await import('../Atmosphere')
  const atmosphere = new Atmosphere()
  atmosphere.authObj = {sub: 'user1'} as AuthToken
  atmosphere.getSubscriptionClient()
  const sessionSocket = mockSockets.at(-1)!
  sessionSocket.acknowledge()
  await jest.advanceTimersByTimeAsync(0)

  atmosphere.invalidateSession('Session invalidated')
  sessionSocket.closeAsForbidden()
  await jest.advanceTimersByTimeAsync(60_000)
  mockSockets.slice(1).forEach((reconnectSocket) => reconnectSocket.closeAsForbidden())
  await jest.advanceTimersByTimeAsync(60_000)

  expect(commitMutation).toHaveBeenCalledTimes(1)
  expect(mockSockets).toHaveLength(1)
})

test('a sign-out that fails leaves the page where it is, without saying it worked', async () => {
  commitMutation.mockImplementationOnce((_environment, {onError}) => {
    onError?.(new Error('Failed to fetch'))
    return {dispose: () => {}}
  })
  const {default: Atmosphere} = await import('../Atmosphere')
  const atmosphere = new Atmosphere()
  atmosphere.authObj = {sub: 'user1'} as AuthToken
  const addSnackbar = jest.fn()
  atmosphere.eventEmitter.on('addSnackbar', addSnackbar)

  atmosphere.invalidateSession('You’ve been logged out successfully.')
  await jest.advanceTimersByTimeAsync(10_000)

  expect(commitMutation).toHaveBeenCalledTimes(1)
  expect(addSnackbar).not.toHaveBeenCalled()
  expect(window.location.href).toBe('')
})

test.each([
  ['its answer', ['answer', 'close']],
  ['its socket’s close', ['close', 'answer']]
] as const)(
  'signing out everywhere signs the page out once when %s arrives first',
  async (_firstArrival, arrivals) => {
    const {default: Atmosphere} = await import('../Atmosphere')
    const {default: InvalidateSessionsMutation} = await import(
      '../mutations/InvalidateSessionsMutation'
    )
    const atmosphere = new Atmosphere()
    atmosphere.authObj = {sub: 'user1'} as AuthToken
    atmosphere.getSubscriptionClient()
    const sessionSocket = mockSockets.at(-1)!
    sessionSocket.acknowledge()
    await jest.advanceTimersByTimeAsync(0)
    const onCompleted = jest.fn()
    InvalidateSessionsMutation(atmosphere, {}, {onError: jest.fn(), onCompleted})
    const [, invalidateSessionsConfig] = commitMutation.mock.calls[0]!
    for (const arrival of arrivals) {
      if (arrival === 'answer') invalidateSessionsConfig.onCompleted?.({}, null)
      else sessionSocket.closeAsForbidden()
    }
    await jest.advanceTimersByTimeAsync(60_000)
    expect(commitMutation).toHaveBeenCalledTimes(2)
    expect(onCompleted).toHaveBeenCalledTimes(1)
    expect(mockSockets).toHaveLength(1)
  }
)
