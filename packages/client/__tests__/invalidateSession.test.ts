import {commitMutation as commitMutationReal} from 'react-relay'
import {commitLocalUpdate} from 'relay-runtime'
import type Atmosphere from '../Atmosphere'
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
    this.closeWith(4403, 'Session invalidated')
  }
  closeWith(code: number, reason: string) {
    this.readyState = MockWebSocket.CLOSED
    this.onclose?.({code, reason, wasClean: true})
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

type CookieChangeListener = (event: Pick<CookieChangeEvent, 'changed' | 'deleted'>) => void
const commitMutation = jest.mocked(commitMutationReal)
const cookieChangeListeners = new Set<CookieChangeListener>()
const deletedDatabases: string[] = []

beforeEach(() => {
  commitMutation.mockReset()
  mockSockets.length = 0
  cookieChangeListeners.clear()
  deletedDatabases.length = 0
  jest.useFakeTimers()
  Object.assign(globalThis, {
    __APP_VERSION__: '1.0.0',
    indexedDB: {
      databases: async () => [{name: 'page:private'}],
      deleteDatabase: (name: string) => deletedDatabases.push(name)
    }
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
  Object.defineProperty(globalThis, 'window', {
    value: {
      location: {protocol: 'https:', host: 'example.test', href: ''},
      document,
      setTimeout,
      clearTimeout,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      cookieStore: {
        addEventListener: (_type: string, listener: CookieChangeListener) =>
          cookieChangeListeners.add(listener),
        removeEventListener: (_type: string, listener: CookieChangeListener) =>
          cookieChangeListeners.delete(listener)
      }
    },
    configurable: true
  })
})
afterEach(() => {
  jest.useRealTimers()
})

const encodeTokenPart = (part: object) => Buffer.from(JSON.stringify(part)).toString('base64url')
const makeReadableToken = (claims: {sub: string; jti: string}, lifespanSeconds = 3600) =>
  `${encodeTokenPart({alg: 'none', typ: 'JWT'})}.${encodeTokenPart({
    ...claims,
    tms: [],
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + lifespanSeconds
  })}.`

type CookieChangeKind = 'changed' | 'deleted'
const setAuthCookie = (value: string | null, cookieChangeKind: CookieChangeKind) => {
  document.cookie = value === null ? '' : `authToken=${value}`
  const event =
    cookieChangeKind === 'changed'
      ? {changed: [{name: 'authToken', value: value ?? undefined}], deleted: []}
      : {changed: [], deleted: [{name: 'authToken'}]}
  cookieChangeListeners.forEach((listener) => listener(event))
}
const signOutBrowser = (cookieChangeKind: CookieChangeKind) =>
  setAuthCookie(cookieChangeKind === 'changed' ? '' : null, cookieChangeKind)

const completeSignOuts = () => {
  commitMutation.mockImplementation((_environment, {onCompleted}) => {
    Promise.resolve().then(() => onCompleted?.({}, null))
    return {dispose: () => {}}
  })
}
const failNextSignOut = () => {
  commitMutation.mockImplementationOnce((_environment, {onError}) => {
    Promise.resolve().then(() => onError?.(new Error('Failed to fetch')))
    return {dispose: () => {}}
  })
}

const refuseReconnects = () => {
  mockSockets
    .slice(1)
    .filter(({readyState}) => readyState !== MockWebSocket.CLOSED)
    .forEach((reconnectSocket) => reconnectSocket.closeWith(4403, 'Forbidden'))
}

const openPrivatePage = async ({withSocket}: {withSocket: boolean}) => {
  document.cookie = `authToken=${makeReadableToken({sub: 'user1', jti: 'session1'})}`
  const {default: Atmosphere} = await import('../Atmosphere')
  const atmosphere = new Atmosphere()
  atmosphere.registerCookieListener(window)
  commitLocalUpdate(atmosphere, (store) => {
    store.get('page1') ?? store.create('page1', 'Page')
  })
  if (withSocket) {
    atmosphere.getSubscriptionClient()
    mockSockets.at(-1)!.acknowledge()
  }
  await jest.advanceTimersByTimeAsync(0)
  return atmosphere
}

const expectSignedOutAndGone = (atmosphere: Atmosphere, signOutRequestCount = 1) => {
  expect(commitMutation).toHaveBeenCalledTimes(signOutRequestCount)
  expect(atmosphere.authObj).toBeNull()
  expect(atmosphere.getStore().getSource().has('page1')).toBe(true)
  expect(deletedDatabases).toEqual(['page:private'])
  expect(window.location.href).toBe('/')
}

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
  document.cookie = `authToken=${makeReadableToken({sub: 'user1', jti: 'session1'})}`
  failNextSignOut()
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

describe.each<CookieChangeKind>(['changed', 'deleted'])(
  'when the browser signs out in another tab (cookie %s)',
  (cookieChangeKind) => {
    test('a tab on a private page signs out once and leaves', async () => {
      completeSignOuts()
      const atmosphere = await openPrivatePage({withSocket: true})
      const addSnackbar = jest.fn()
      atmosphere.eventEmitter.on('addSnackbar', addSnackbar)

      signOutBrowser(cookieChangeKind)
      mockSockets[0]!.closeWith(1012, 'Session changed')
      await jest.advanceTimersByTimeAsync(5000)
      refuseReconnects()
      await jest.advanceTimersByTimeAsync(5000)

      expectSignedOutAndGone(atmosphere)
      expect(addSnackbar).toHaveBeenCalledWith(
        expect.objectContaining({message: 'You’ve been logged out successfully.'})
      )
    })

    test('a tab whose socket is down signs out and leaves', async () => {
      completeSignOuts()
      const atmosphere = await openPrivatePage({withSocket: false})

      signOutBrowser(cookieChangeKind)
      await jest.advanceTimersByTimeAsync(5000)

      expectSignedOutAndGone(atmosphere)
    })

    test('a tab whose sign-out request fails still leaves', async () => {
      failNextSignOut()
      const atmosphere = await openPrivatePage({withSocket: true})

      signOutBrowser(cookieChangeKind)
      await jest.advanceTimersByTimeAsync(5000)

      expectSignedOutAndGone(atmosphere)
    })

    test('a tab whose own sign-out failed earlier leaves', async () => {
      completeSignOuts()
      failNextSignOut()
      const atmosphere = await openPrivatePage({withSocket: true})
      atmosphere.invalidateSession('You’ve been logged out successfully.')
      await jest.advanceTimersByTimeAsync(5000)
      expect(window.location.href).toBe('')

      signOutBrowser(cookieChangeKind)
      await jest.advanceTimersByTimeAsync(5000)

      expectSignedOutAndGone(atmosphere, 2)
    })
  }
)

test('a tab that hears its socket close before the cookie clears signs out once and leaves', async () => {
  completeSignOuts()
  const atmosphere = await openPrivatePage({withSocket: true})

  mockSockets[0]!.closeWith(1012, 'Session changed')
  await jest.advanceTimersByTimeAsync(5000)
  refuseReconnects()
  await jest.advanceTimersByTimeAsync(50)
  signOutBrowser('deleted')
  await jest.advanceTimersByTimeAsync(5000)

  expectSignedOutAndGone(atmosphere)
})

test('a tab whose cookie clears before it starts listening signs out and leaves', async () => {
  completeSignOuts()
  document.cookie = `authToken=${makeReadableToken({sub: 'user1', jti: 'session1'})}`
  const {default: Atmosphere} = await import('../Atmosphere')
  const atmosphere = new Atmosphere()
  commitLocalUpdate(atmosphere, (store) => {
    store.get('page1') ?? store.create('page1', 'Page')
  })

  document.cookie = ''
  atmosphere.registerCookieListener(window)
  await jest.advanceTimersByTimeAsync(5000)

  expectSignedOutAndGone(atmosphere)
})

test('a session whose cookie runs out says it expired', async () => {
  completeSignOuts()
  document.cookie = `authToken=${makeReadableToken({sub: 'user1', jti: 'session1'}, 60)}`
  const {default: Atmosphere} = await import('../Atmosphere')
  const atmosphere = new Atmosphere()
  atmosphere.registerCookieListener(window)
  const addSnackbar = jest.fn()
  atmosphere.eventEmitter.on('addSnackbar', addSnackbar)

  await jest.advanceTimersByTimeAsync(60_000)
  signOutBrowser('deleted')
  await jest.advanceTimersByTimeAsync(5000)

  expect(addSnackbar).toHaveBeenCalledWith(
    expect.objectContaining({message: 'Your session has expired. Please log in again.'})
  )
  expect(window.location.href).toBe('/')
})

test('the tab that signs out sends one request, though its own cookie clears', async () => {
  completeSignOuts()
  const atmosphere = await openPrivatePage({withSocket: true})

  atmosphere.invalidateSession('You’ve been logged out successfully.')
  signOutBrowser('changed')
  signOutBrowser('deleted')
  await jest.advanceTimersByTimeAsync(5000)

  expectSignedOutAndGone(atmosphere)
})

test.each<CookieChangeKind>(['changed', 'deleted'])(
  'a newer token for the same person becomes the tab’s token without a sign-out (cookie %s)',
  async (cookieChangeKind) => {
    const atmosphere = await openPrivatePage({withSocket: true})
    const renewedToken = makeReadableToken({sub: 'user1', jti: 'session2'})

    setAuthCookie(renewedToken, cookieChangeKind)
    await jest.advanceTimersByTimeAsync(5000)

    expect(commitMutation).not.toHaveBeenCalled()
    expect(atmosphere.authObj).toEqual(expect.objectContaining({sub: 'user1', jti: 'session2'}))
    expect(window.location.href).toBe('')
  }
)

test('signing in as someone else in another tab starts the tab over as them, without a sign-out', async () => {
  await openPrivatePage({withSocket: true})

  setAuthCookie(makeReadableToken({sub: 'user2', jti: 'session3'}), 'changed')
  await jest.advanceTimersByTimeAsync(5000)

  expect(commitMutation).not.toHaveBeenCalled()
  expect(window.location.href).toBe('/')
})

test('a tab that slept through a sign-out and a sign-in as someone else starts over as them, without a sign-out', async () => {
  await openPrivatePage({withSocket: true})
  const otherAccountToken = makeReadableToken({sub: 'user2', jti: 'session3'})

  // a frozen tab hears the cookie's changes once it wakes, when the cookie already belongs to the other account
  setAuthCookie(otherAccountToken, 'deleted')
  setAuthCookie(otherAccountToken, 'changed')
  await jest.advanceTimersByTimeAsync(5000)

  expect(commitMutation).not.toHaveBeenCalled()
  expect(window.location.href).toBe('/')
})

test('signing in from a signed-out tab follows the cookie where the tab is', async () => {
  const {default: Atmosphere} = await import('../Atmosphere')
  const atmosphere = new Atmosphere()
  atmosphere.registerCookieListener(window)

  setAuthCookie(makeReadableToken({sub: 'user1', jti: 'session1'}), 'changed')
  await jest.advanceTimersByTimeAsync(5000)

  expect(atmosphere.viewerId).toBe('user1')
  expect(window.location.href).toBe('')
})

test('a tab that is not signed in stays where it is when the cookie clears', async () => {
  const {default: Atmosphere} = await import('../Atmosphere')
  const atmosphere = new Atmosphere()
  atmosphere.registerCookieListener(window)

  signOutBrowser('changed')
  signOutBrowser('deleted')
  await jest.advanceTimersByTimeAsync(5000)

  expect(commitMutation).not.toHaveBeenCalled()
  expect(atmosphere.authObj).toBeNull()
  expect(window.location.href).toBe('')
})
