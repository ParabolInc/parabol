import type Atmosphere from '../../Atmosphere'
import {reportClientWarning} from '../reportClientError'

type ClientOptions = {
  generateID: () => string
  on: {
    closed: (event: unknown) => void
    connected: (socket: unknown, payload: unknown, wasRetry: boolean) => Promise<void>
  }
}

let clientOptions: ClientOptions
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
  dropConnection() {
    this.readyState = MockWebSocket.CLOSED
    this.onerror?.({isTrusted: true})
    this.onclose?.({code: 1006, reason: '', wasClean: false})
  }
}

jest.mock('graphql-ws', () => {
  const graphqlWs = jest.requireActual('graphql-ws')
  return {
    ...graphqlWs,
    createClient: (options: ClientOptions) => {
      clientOptions = options
      return graphqlWs.createClient({...options, webSocketImpl: MockWebSocket})
    }
  }
})
jest.mock('relay-runtime', () => ({commitLocalUpdate: jest.fn()}))
jest.mock('../reportClientError', () => ({reportClientWarning: jest.fn()}))

const consoleError = console.error
const loggedToConsole = jest.fn()

beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers()
  mockSockets.length = 0
  console.error = loggedToConsole
  Object.assign(globalThis, {__APP_VERSION__: '15.16.0'})
  Object.defineProperty(globalThis, 'window', {
    value: {
      location: {protocol: 'https:', host: 'example.test'},
      setTimeout,
      clearTimeout,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn()
    },
    configurable: true
  })
  Object.defineProperty(globalThis, 'document', {
    value: {
      visibilityState: 'visible',
      addEventListener: jest.fn(),
      removeEventListener: jest.fn()
    },
    configurable: true
  })
})
afterEach(() => {
  console.error = consoleError
  jest.useRealTimers()
})

test('a socket that closes before it ever connects stays disconnected without logging a console error', async () => {
  const {createWSClient} = await import('../createWSClient')
  const atmosphere = {authObj: null} as unknown as Atmosphere
  createWSClient(atmosphere)
  clientOptions.on.closed({code: 1006, reason: ''})
  expect(atmosphere.isSocketConnected).toBe(false)
  expect(loggedToConsole).not.toHaveBeenCalled()
})

test('a socket that drops after the session signs out stops retrying without reporting it', async () => {
  const {createWSClient} = await import('../createWSClient')
  const atmosphere = {authObj: {sub: 'user1'}} as unknown as Atmosphere
  createWSClient(atmosphere)
  atmosphere.authObj = null
  mockSockets.at(-1)!.dropConnection()
  await jest.advanceTimersByTimeAsync(60_000)
  expect(mockSockets).toHaveLength(1)
  expect(loggedToConsole).not.toHaveBeenCalled()
  expect(reportClientWarning).not.toHaveBeenCalled()
})

test('every operation gets its own UUID, so the server can tell a mutation sent again from a new one', async () => {
  const {createWSClient} = await import('../createWSClient')
  createWSClient({authObj: null} as unknown as Atmosphere)
  const ids = [clientOptions.generateID(), clientOptions.generateID()]
  ids.forEach((id) => {
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
  })
  expect(ids[1]).not.toBe(ids[0])
})

test.each([
  {code: 4406, reason: 'Subprotocol not acceptable'},
  {code: 4400, reason: 'Bad request'}
])(
  'a signed in socket that closes for good with $code reports why once',
  async ({code, reason}) => {
    const {createWSClient} = await import('../createWSClient')
    const atmosphere = {authObj: {sub: 'user1'}} as unknown as Atmosphere
    createWSClient(atmosphere)
    mockSockets.at(-1)!.onclose?.({code, reason, wasClean: true})
    await jest.advanceTimersByTimeAsync(0)
    expect(reportClientWarning).toHaveBeenCalledTimes(1)
    expect(reportClientWarning).toHaveBeenCalledWith(
      'WebSocketCloseError',
      `closed ${code} ${reason}`
    )
    expect(loggedToConsole).not.toHaveBeenCalled()
  }
)

type Workers = {installing?: object; waiting?: object; active?: object}

// the browser rejects an update of a registration with no worker left
const createRegistration = ({installing, waiting, active}: Workers) => ({
  installing: installing ?? null,
  waiting: waiting ?? null,
  active: active ?? null,
  update: jest.fn(() =>
    installing || waiting || active
      ? Promise.resolve()
      : Promise.reject(
          Object.assign(new Error('newestWorker is null'), {name: 'InvalidStateError'})
        )
  )
})

const connectToNewerServer = async (registration: ReturnType<typeof createRegistration>) => {
  Object.defineProperty(globalThis, 'navigator', {
    value: {serviceWorker: {ready: Promise.resolve(registration)}},
    configurable: true
  })
  const {createWSClient} = await import('../createWSClient')
  const atmosphere = {authObj: {sub: 'user1'}} as unknown as Atmosphere
  createWSClient(atmosphere)
  await clientOptions.on.connected({}, {version: '15.17.0'}, false)
  await jest.advanceTimersByTimeAsync(0)
}

test.each<Workers>([{installing: {}}, {waiting: {}}, {active: {}}])(
  'an outdated client asks its service worker registration with %o for the newer build',
  async (workers) => {
    const registration = createRegistration(workers)
    await connectToNewerServer(registration)
    expect(registration.update).toHaveBeenCalledTimes(1)
    expect(loggedToConsole).not.toHaveBeenCalled()
  }
)

test('an outdated client whose service worker registration the browser cleared leaves it alone', async () => {
  const registration = createRegistration({})
  await connectToNewerServer(registration)
  expect(registration.update).not.toHaveBeenCalled()
  expect(loggedToConsole).not.toHaveBeenCalled()
})
