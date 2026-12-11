import '../extensions/__tests__/installHappyDom'
import {providerManager} from '../providerManager'

jest.mock('@hocuspocus/provider', () => {
  type Listener = (payload?: unknown) => void
  const WebSocketStatus = {Connected: 'connected', Disconnected: 'disconnected'}
  class HocuspocusProvider {
    synced = false
    awareness = null
    document: unknown
    onAuthenticationFailed: (payload: {reason: string}) => void
    listeners: Record<string, Set<Listener>> = {}
    effectiveName: string
    // like the real socket, detaching a doc it holds sends the server a Close for that doc
    configuration = {
      websocketProvider: {
        status: 'connected',
        configuration: {providerMap: new Map<string, unknown>()},
        sentCloses: [] as string[]
      }
    }
    isAttached = false
    sendToken = jest.fn(async () => {})
    startSync = jest.fn()
    attach = jest.fn(() => {
      this.isAttached = true
      this.configuration.websocketProvider.configuration.providerMap.set(this.effectiveName, this)
    })
    detach = jest.fn(() => {
      const {websocketProvider} = this.configuration
      if (websocketProvider.configuration.providerMap.delete(this.effectiveName)) {
        websocketProvider.sentCloses.push(this.effectiveName)
      }
      this.isAttached = false
    })
    constructor({
      name,
      document,
      onAuthenticationFailed
    }: {
      name: string
      document: unknown
      onAuthenticationFailed: (payload: {reason: string}) => void
    }) {
      this.effectiveName = name
      this.document = document
      this.onAuthenticationFailed = onAuthenticationFailed
    }
    failAuthentication(reason: string) {
      this.onAuthenticationFailed({reason})
      this.emit('authenticationFailed', {reason})
    }
    on(eventName: string, listener: Listener) {
      this.listeners[eventName] ??= new Set()
      this.listeners[eventName].add(listener)
    }
    off(eventName: string, listener: Listener) {
      this.listeners[eventName]?.delete(listener)
    }
    emit(eventName: string, payload?: unknown) {
      this.listeners[eventName]?.forEach((listener) => listener(payload))
    }
    destroy() {
      this.listeners = {}
    }
  }
  class HocuspocusProviderWebsocket {
    listeners: Record<string, Set<Listener>> = {}
    webSocket = {close: jest.fn()}
    on(eventName: string, listener: Listener) {
      this.listeners[eventName] ??= new Set()
      this.listeners[eventName].add(listener)
    }
    off(eventName: string, listener: Listener) {
      this.listeners[eventName]?.delete(listener)
    }
    emit(eventName: string, payload?: unknown) {
      this.listeners[eventName]?.forEach((listener) => listener(payload))
    }
  }
  return {HocuspocusProvider, HocuspocusProviderWebsocket, WebSocketStatus}
})
jest.mock('../../Atmosphere', () => ({
  __esModule: true,
  default: {closeHandlers: new Set(), current: null}
}))

type FakeProvider = {
  emit: (eventName: string, payload?: unknown) => void
  failAuthentication: (reason: string) => void
  sendToken: jest.Mock
  startSync: jest.Mock
  attach: jest.Mock
  detach: jest.Mock
  isAttached: boolean
  configuration: {websocketProvider: {status: string; sentCloses: string[]}}
}

type FakeSocket = {
  listeners: Record<string, Set<unknown>>
  webSocket: {close: jest.Mock}
  emit: (eventName: string, payload?: unknown) => void
}
const getSocket = () => providerManager.getSocket() as unknown as FakeSocket

const flushPromises = () => new Promise((resolve) => setImmediate(resolve))
const closeWith = (provider: FakeProvider, reason: string) =>
  provider.emit('close', {event: {code: 1000, reason}})

beforeEach(() => {
  jest.useFakeTimers({doNotFake: ['setImmediate']})
})

afterEach(() => {
  Object.values(providerManager.providers).forEach((entry) => {
    entry.count = 0
  })
  Object.keys(providerManager.providers).forEach((documentName) => {
    providerManager.destroy(documentName)
  })
  getSocket().listeners = {}
  getSocket().webSocket.close.mockClear()
  providerManager.socketViewerId = null
  jest.useRealTimers()
})

test('signs the document in again when the server closes it for an access change', async () => {
  const provider = providerManager.get('page:7') as unknown as FakeProvider
  closeWith(provider, 'AccessChanged')
  await flushPromises()
  expect(provider.sendToken).toHaveBeenCalledTimes(1)
  expect(provider.startSync).toHaveBeenCalledTimes(1)
  expect(provider.detach).not.toHaveBeenCalled()
})

test('ignores other closes', async () => {
  const provider = providerManager.get('page:7') as unknown as FakeProvider
  closeWith(provider, 'Server closed the connection')
  await flushPromises()
  expect(provider.sendToken).not.toHaveBeenCalled()
  expect(provider.startSync).not.toHaveBeenCalled()
})

test('waits for the socket when it is not connected', async () => {
  const provider = providerManager.get('page:7') as unknown as FakeProvider
  provider.configuration.websocketProvider.status = 'disconnected'
  closeWith(provider, 'AccessChanged')
  await flushPromises()
  expect(provider.sendToken).not.toHaveBeenCalled()
})

test('forgets a stored refusal before signing in again', async () => {
  const provider = providerManager.get('page:7') as unknown as FakeProvider
  provider.failAuthentication('Unauthorized')
  expect(providerManager.getAuthenticationFailure('page:7')).toBe('Unauthorized')
  providerManager.reauthenticate('page:7')
  expect(providerManager.getAuthenticationFailure('page:7')).toBeUndefined()
  expect(provider.isAttached).toBe(true)
})

test('a denied page stops asking the server on every reconnect', () => {
  const provider = providerManager.register('page:7') as unknown as FakeProvider
  provider.failAuthentication('Unauthorized')
  expect(provider.detach).toHaveBeenCalledTimes(1)
  expect(provider.isAttached).toBe(false)
})

test('a denied doc leaves the socket without a Close, which the server would replay on its next sign-in', () => {
  const provider = providerManager.register('page:7') as unknown as FakeProvider
  provider.failAuthentication('Unauthorized')
  expect(provider.configuration.websocketProvider.sentCloses).toEqual([])
})

test('denying one page leaves the other docs on the socket', () => {
  const deniedProvider = providerManager.register('page:7') as unknown as FakeProvider
  const openProvider = providerManager.register('page:8') as unknown as FakeProvider
  deniedProvider.failAuthentication('Unauthorized')
  expect(openProvider.detach).not.toHaveBeenCalled()
  expect(openProvider.isAttached).toBe(true)
})

test('a denied page that opens again gets one more try', () => {
  const provider = providerManager.register('page:7') as unknown as FakeProvider
  provider.failAuthentication('Unauthorized')
  providerManager.unregister('page:7')
  expect(providerManager.register('page:7')).toBe(provider)
  expect(provider.attach).toHaveBeenCalledTimes(2)
  expect(provider.isAttached).toBe(true)
  expect(providerManager.getAuthenticationFailure('page:7')).toBeUndefined()
})

test('a page granted again after a refusal signs in again', () => {
  const provider = providerManager.register('page:7') as unknown as FakeProvider
  provider.failAuthentication('Unauthorized')
  providerManager.reauthenticate('page:7')
  expect(provider.attach).toHaveBeenCalledTimes(2)
  expect(provider.sendToken).not.toHaveBeenCalled()
})

test('a denied meeting stays detached when its card registers it again', () => {
  const provider = providerManager.register('meeting:3') as unknown as FakeProvider
  provider.failAuthentication('Unauthorized')
  providerManager.unregister('meeting:3')
  providerManager.register('meeting:3')
  expect(provider.attach).toHaveBeenCalledTimes(1)
  expect(provider.isAttached).toBe(false)
})

test('signing in reconnects the socket and gives each doc it denied one more try', () => {
  const page = providerManager.register('page:7') as unknown as FakeProvider
  const meeting = providerManager.register('meeting:3') as unknown as FakeProvider
  page.failAuthentication('Unauthorized')
  meeting.failAuthentication('Unauthorized')
  providerManager.followViewer('user1')
  expect(getSocket().webSocket.close).toHaveBeenCalledTimes(1)
  expect(page.isAttached).toBe(false)
  getSocket().emit('open')
  expect(page.isAttached).toBe(true)
  expect(meeting.isAttached).toBe(true)
  expect(providerManager.getAuthenticationFailure('page:7')).toBeUndefined()
})

test('signing in as someone else reconnects the socket', () => {
  providerManager.socketViewerId = 'user1'
  providerManager.register('page:7')
  providerManager.followViewer('user2')
  expect(getSocket().webSocket.close).toHaveBeenCalledTimes(1)
})

test('a refreshed session for the same person keeps the socket', () => {
  providerManager.socketViewerId = 'user1'
  providerManager.register('page:7')
  providerManager.followViewer('user1')
  expect(getSocket().webSocket.close).not.toHaveBeenCalled()
})

test('signing out leaves the socket for the tab to tear down', () => {
  providerManager.socketViewerId = 'user1'
  providerManager.register('page:7')
  providerManager.followViewer(null)
  expect(getSocket().webSocket.close).not.toHaveBeenCalled()
})

test('an ordinary reconnect leaves a denied page alone', () => {
  const provider = providerManager.register('page:7') as unknown as FakeProvider
  provider.failAuthentication('Unauthorized')
  getSocket().emit('open')
  expect(provider.isAttached).toBe(false)
})

test('a page refused for too many requests keeps its place on the socket', () => {
  const provider = providerManager.register('page:7') as unknown as FakeProvider
  provider.failAuthentication('TooManyRequests')
  expect(provider.detach).not.toHaveBeenCalled()
})

test('meetings keep their behavior on an access change', async () => {
  const provider = providerManager.get('meeting:3') as unknown as FakeProvider
  closeWith(provider, 'AccessChanged')
  await flushPromises()
  expect(provider.sendToken).not.toHaveBeenCalled()
})

test('a background write opens the page as nested so a missing page never navigates away', () => {
  providerManager.openSynced('page:7', 1000)
  expect(providerManager.providers['page:7']!.isNestedOnly).toBe(true)
})
