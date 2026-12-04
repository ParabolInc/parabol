import {commitMutation as commitMutationReal} from 'react-relay'
import type {RequestParameters} from 'relay-runtime'
import type {AuthToken} from '../types/AuthToken'
import deletePageDatabasesReal from '../utils/deletePageDatabases'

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
jest.mock('../utils/deletePageDatabases', () => ({__esModule: true, default: jest.fn()}))

const commitMutation = jest.mocked(commitMutationReal)
const deletePageDatabases = jest.mocked(deletePageDatabasesReal)

type CookieChangeListener = (event: {changed: {name: string; value?: string}[]}) => void
const cookieChangeListeners: CookieChangeListener[] = []

const toAuthToken = (userId: string, rol?: AuthToken['rol']) => {
  const iat = Math.floor(Date.now() / 1000)
  const [header, payload] = [{alg: 'none'}, {sub: userId, iat, exp: iat + 3600, rol}].map(
    (tokenPart) => Buffer.from(JSON.stringify(tokenPart)).toString('base64url')
  )
  return `${header}.${payload}.`
}

const toReadableAuthCookie = (userId: string, rol?: AuthToken['rol']) =>
  `authToken=${toAuthToken(userId, rol)}`

const loadPageAs = async (userId: string | null, rol?: AuthToken['rol']) => {
  document.cookie = userId ? toReadableAuthCookie(userId, rol) : ''
  const {default: Atmosphere} = await import('../Atmosphere')
  const atmosphere = new Atmosphere()
  atmosphere.registerCookieListener(window)
  return atmosphere
}

const signInOnAnotherTab = (userId: string) => {
  const authToken = toAuthToken(userId)
  document.cookie = `authToken=${authToken}`
  cookieChangeListeners.forEach((listener) =>
    listener({changed: [{name: 'authToken', value: authToken}]})
  )
}

const answerSignOut = (callIndex: number, browserCookie = document.cookie) => {
  document.cookie = browserCookie
  commitMutation.mock.calls[callIndex]![1].onCompleted?.({}, null)
}

const failSignOut = (callIndex: number) => {
  commitMutation.mock.calls[callIndex]![1].onError?.(new Error('Failed to fetch'))
}

beforeEach(() => {
  commitMutation.mockClear()
  deletePageDatabases.mockClear()
  mockSockets.length = 0
  cookieChangeListeners.length = 0
  jest.useFakeTimers()
  Object.assign(globalThis, {__APP_VERSION__: '1.0.0'})
  Object.defineProperty(globalThis, 'window', {
    value: {
      location: {protocol: 'https:', host: 'example.test', href: '', reload: jest.fn()},
      setTimeout,
      clearTimeout,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      cookieStore: {
        addEventListener: (_type: string, listener: CookieChangeListener) => {
          cookieChangeListeners.push(listener)
        },
        removeEventListener: jest.fn()
      }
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

test('a sign-out the person asks for does not ask to keep a live session', async () => {
  const {default: Atmosphere} = await import('../Atmosphere')
  const atmosphere = new Atmosphere()
  atmosphere.authObj = {sub: 'user1'} as AuthToken

  atmosphere.invalidateSession('You’ve been logged out successfully.')

  expect(commitMutation).toHaveBeenCalledTimes(1)
  expect(commitMutation.mock.calls[0]![1]).toMatchObject({variables: {keepLiveSession: false}})
})

test.each([
  ['the page loaded as them', 'user1', false],
  ['they signed in after the page loaded signed out', null, false],
  ['they signed in after the page was cleared', 'user2', true]
])(
  'a sign-out the page starts on its own reloads the page in place while the person it signed in as is still signed in, when %s',
  async (_signIn, pageViewerId, isPageCleared) => {
    const atmosphere = await loadPageAs(pageViewerId)
    if (isPageCleared) atmosphere.close()
    signInOnAnotherTab('user1')
    const addSnackbar = jest.fn()
    atmosphere.eventEmitter.on('addSnackbar', addSnackbar)

    atmosphere.invalidateSession('Session invalidated', {keepLiveSession: true})
    answerSignOut(0)
    await jest.advanceTimersByTimeAsync(10_000)

    expect(window.location.reload).toHaveBeenCalledTimes(1)
    expect(window.location.href).toBe('')
    expect(addSnackbar).not.toHaveBeenCalled()
  }
)

test.each([
  ['the browser is signed out', 'user1', null, true, true],
  ['the page was never signed in', null, null, true, true],
  ['someone else signed in on another tab', 'user1', 'user2', true, false],
  [
    'the person asked for it, though the same person is still signed in',
    'user1',
    null,
    false,
    false
  ]
])(
  'a sign-out says so, clears the page’s copies and goes home when %s',
  async (_browserState, pageViewerId, otherTabViewerId, keepLiveSession, isBrowserSignedOut) => {
    const atmosphere = await loadPageAs(pageViewerId)
    if (otherTabViewerId) signInOnAnotherTab(otherTabViewerId)
    const addSnackbar = jest.fn()
    atmosphere.eventEmitter.on('addSnackbar', addSnackbar)

    atmosphere.invalidateSession('Signed out', {keepLiveSession})
    answerSignOut(0, isBrowserSignedOut ? '' : document.cookie)
    await jest.advanceTimersByTimeAsync(1000)

    expect(addSnackbar).toHaveBeenCalledWith(expect.objectContaining({message: 'Signed out'}))
    expect(deletePageDatabases).toHaveBeenCalledTimes(1)
    expect(window.location.href).toBe('/')
    expect(window.location.reload).not.toHaveBeenCalled()
  }
)

test.each([
  [
    'the page’s own answers first',
    [
      [0, toReadableAuthCookie('user1')],
      [1, '']
    ]
  ],
  [
    'the person’s answers first',
    [
      [1, ''],
      [0, '']
    ]
  ],
  [
    'the page’s own fails first',
    [
      [0, null],
      [1, '']
    ]
  ]
] as const)(
  'a sign-out the person asks for while the page signs out on its own still goes out, and the page goes home when %s',
  async (_answerOrder, answers) => {
    const atmosphere = await loadPageAs('user1')
    const addSnackbar = jest.fn()
    atmosphere.eventEmitter.on('addSnackbar', addSnackbar)

    atmosphere.invalidateSession('Session invalidated', {keepLiveSession: true})
    atmosphere.invalidateSession('Not signed in', {keepLiveSession: true})
    atmosphere.invalidateSession('You’ve been logged out successfully.')
    atmosphere.invalidateSession('Unauthenticated', {keepLiveSession: true})
    atmosphere.invalidateSession('You’ve been logged out successfully.')
    expect(commitMutation.mock.calls.map(([, {variables}]) => variables)).toEqual([
      {keepLiveSession: true},
      {keepLiveSession: false}
    ])

    answers.forEach(([callIndex, browserCookie]) =>
      browserCookie === null ? failSignOut(callIndex) : answerSignOut(callIndex, browserCookie)
    )
    await jest.advanceTimersByTimeAsync(1000)

    expect(window.location.reload).not.toHaveBeenCalled()
    expect(addSnackbar.mock.calls).toEqual([
      [expect.objectContaining({message: 'You’ve been logged out successfully.'})]
    ])
    expect(window.location.href).toBe('/')
  }
)

test.each([
  ['clears the page when it signs the browser out', null, true],
  ['clears the page when it finds someone else signed in', 'user2', true],
  ['leaves the page as it is when it finds the same person still signed in', 'user1', false]
] as const)(
  'while the person’s sign-out is still pending, a sign-out the page started before it %s',
  async (_outcome, signedInViewerId, isPageCleared) => {
    const atmosphere = await loadPageAs('user1')

    atmosphere.invalidateSession('Session invalidated', {keepLiveSession: true})
    atmosphere.invalidateSession('You’ve been logged out successfully.')
    if (signedInViewerId) signInOnAnotherTab(signedInViewerId)
    answerSignOut(0, signedInViewerId ? document.cookie : '')
    await jest.advanceTimersByTimeAsync(1000)

    expect(atmosphere.authObj === null).toBe(isPageCleared)
    expect(deletePageDatabases).toHaveBeenCalledTimes(isPageCleared ? 1 : 0)
    expect(window.location.reload).not.toHaveBeenCalled()
    expect(window.location.href).toBe('')
  }
)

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
  ['the person’s sign-out failed', false],
  ['a sign-out the page started on its own failed', true]
])('a sign-out still goes out after %s', async (_failure, keepLiveSession) => {
  const atmosphere = await loadPageAs('user1')

  atmosphere.invalidateSession('Signed out', {keepLiveSession})
  failSignOut(0)
  atmosphere.invalidateSession('Signed out', {keepLiveSession})

  expect(commitMutation).toHaveBeenCalledTimes(2)
})

test('someone who signs in after the person’s sign-out failed can still sign out', async () => {
  const atmosphere = await loadPageAs('user1')
  atmosphere.invalidateSession('Session invalidated', {keepLiveSession: true})
  atmosphere.invalidateSession('You’ve been logged out successfully.')
  answerSignOut(0, '')
  failSignOut(1)
  signInOnAnotherTab('user2')

  atmosphere.invalidateSession('Session invalidated', {keepLiveSession: true})
  atmosphere.invalidateSession('You’ve been logged out successfully.')

  expect(commitMutation.mock.calls.map(([, {variables}]) => variables)).toEqual([
    {keepLiveSession: true},
    {keepLiveSession: false},
    {keepLiveSession: true},
    {keepLiveSession: false}
  ])
})

test('a sign-out the page starts on its own goes home when the page loaded as an impersonation and someone else is signed in', async () => {
  const atmosphere = await loadPageAs('user1', 'impersonate')
  atmosphere.tabCheckChannel?.close()
  signInOnAnotherTab('user2')

  atmosphere.invalidateSession('Session invalidated', {keepLiveSession: true})
  answerSignOut(0)
  await jest.advanceTimersByTimeAsync(1000)

  expect(deletePageDatabases).toHaveBeenCalledTimes(1)
  expect(window.location.href).toBe('/')
  expect(window.location.reload).not.toHaveBeenCalled()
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
