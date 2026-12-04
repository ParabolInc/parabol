import {commitMutation as commitMutationReal} from 'react-relay'
import type {RequestParameters} from 'relay-runtime'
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
  sentMessages: {id?: string; type: string}[] = []
  constructor() {
    mockSockets.push(this)
  }
  send(message: string) {
    this.sentMessages.push(JSON.parse(message))
  }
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

test('a socket the server closes for an ended session asks to keep a live session', async () => {
  const {default: Atmosphere} = await import('../Atmosphere')
  const atmosphere = new Atmosphere()
  atmosphere.authObj = {sub: 'user1'} as AuthToken
  atmosphere.getSubscriptionClient()
  const sessionSocket = mockSockets.at(-1)!
  sessionSocket.acknowledge()
  await jest.advanceTimersByTimeAsync(0)

  sessionSocket.closeAsForbidden()
  await jest.advanceTimersByTimeAsync(0)

  expect(commitMutation).toHaveBeenCalledTimes(1)
  expect(commitMutation.mock.calls[0]![1]).toMatchObject({variables: {keepLiveSession: true}})
})

test('a subscription the server ends for an ended session asks to keep a live session', async () => {
  const {default: Atmosphere} = await import('../Atmosphere')
  const atmosphere = new Atmosphere()
  atmosphere.authObj = {sub: 'user1'} as AuthToken
  const notificationOperation: RequestParameters = {
    id: 'notificationDocId',
    name: 'NotificationSubscription',
    operationKind: 'subscription',
    text: null,
    metadata: {}
  }
  atmosphere.fetchOrSubscribe(notificationOperation, {}, {}).subscribe({})
  const sessionSocket = mockSockets.at(-1)!
  sessionSocket.acknowledge()
  await jest.advanceTimersByTimeAsync(0)
  const {id} = sessionSocket.sentMessages.find(({type}) => type === 'subscribe')!

  sessionSocket.onmessage?.({
    data: JSON.stringify({
      id,
      type: 'error',
      payload: [{message: 'Session invalidated', extensions: {code: 'SESSION_INVALIDATED'}}]
    })
  })
  await jest.advanceTimersByTimeAsync(0)

  expect(commitMutation).toHaveBeenCalledTimes(1)
  expect(commitMutation.mock.calls[0]![1]).toMatchObject({variables: {keepLiveSession: true}})
})

test('a sign-out the person asks for signs the browser out', async () => {
  const {default: Atmosphere} = await import('../Atmosphere')
  const atmosphere = new Atmosphere()
  atmosphere.authObj = {sub: 'user1'} as AuthToken

  atmosphere.invalidateSession('You’ve been logged out successfully.')

  expect(commitMutation).toHaveBeenCalledTimes(1)
  expect(commitMutation.mock.calls[0]![1]).toMatchObject({variables: {keepLiveSession: false}})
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
  ['its answer arrives before its socket closes', ['answer', 'close'], {completed: 1, failed: 0}],
  ['its socket closes first, so the request fails', ['close', 'failure'], {completed: 0, failed: 1}]
] as const)(
  'signing out everywhere signs the page out once when %s',
  async (_arrivalOrder, arrivals, callerCallbacks) => {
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
    const onError = jest.fn()
    InvalidateSessionsMutation(atmosphere, {}, {onError, onCompleted})
    const [, invalidateSessionsConfig] = commitMutation.mock.calls[0]!
    const arrivalActions = {
      answer: () => invalidateSessionsConfig.onCompleted?.({}, null),
      failure: () => invalidateSessionsConfig.onError?.(new Error('Session invalidated')),
      close: () => sessionSocket.closeAsForbidden()
    }
    arrivals.forEach((arrival) => arrivalActions[arrival]())
    await jest.advanceTimersByTimeAsync(60_000)
    expect(commitMutation).toHaveBeenCalledTimes(2)
    expect(onCompleted).toHaveBeenCalledTimes(callerCallbacks.completed)
    expect(onError).toHaveBeenCalledTimes(callerCallbacks.failed)
    expect(mockSockets).toHaveLength(1)
  }
)
