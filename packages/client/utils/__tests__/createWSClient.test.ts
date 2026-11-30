import type Atmosphere from '../../Atmosphere'
import {reportClientWarning} from '../reportClientError'

type ClientOptions = {
  on: {
    closed: (event: unknown) => void
    connected: (socket: unknown, payload: unknown, wasRetry: boolean) => Promise<void>
    ping: (received: boolean, payload?: {ackId?: string}) => void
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
  sentMessages: {id?: string; type: string}[] = []
  constructor() {
    mockSockets.push(this)
  }
  send(data: string) {
    this.sentMessages.push(JSON.parse(data))
  }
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

const makeAtmosphere = (fields: object) =>
  ({
    cancelReceivedMutations: jest.fn(),
    markMutationReceived: jest.fn(),
    subscriptionAckHandlers: new Map(),
    retries: new Set(),
    hasCancelledMutations: false,
    ...fields
  }) as unknown as Atmosphere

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
  const atmosphere = makeAtmosphere({authObj: null})
  createWSClient(atmosphere)
  clientOptions.on.closed({code: 1006, reason: ''})
  expect(atmosphere.isSocketConnected).toBe(false)
  expect(loggedToConsole).not.toHaveBeenCalled()
})

test('a socket that drops after the session signs out stops retrying without reporting it', async () => {
  const {createWSClient} = await import('../createWSClient')
  const atmosphere = makeAtmosphere({authObj: {sub: 'user1'}})
  createWSClient(atmosphere)
  atmosphere.authObj = null
  mockSockets.at(-1)!.dropConnection()
  await jest.advanceTimersByTimeAsync(60_000)
  expect(mockSockets).toHaveLength(1)
  expect(loggedToConsole).not.toHaveBeenCalled()
  expect(reportClientWarning).not.toHaveBeenCalled()
})

test.each([
  {code: 4406, reason: 'Subprotocol not acceptable'},
  {code: 4400, reason: 'Bad request'}
])(
  'a signed in socket that closes for good with $code reports why once',
  async ({code, reason}) => {
    const {createWSClient} = await import('../createWSClient')
    const atmosphere = makeAtmosphere({authObj: {sub: 'user1'}})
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

test('a receipt marks the mutation it names as received by the server', async () => {
  const {createWSClient} = await import('../createWSClient')
  const atmosphere = makeAtmosphere({authObj: {sub: 'user1'}})
  createWSClient(atmosphere)
  clientOptions.on.ping(true, {ackId: 'mutation1'})
  expect(atmosphere.markMutationReceived).toHaveBeenCalledWith('mutation1')
})

test('a closed socket cancels the mutations the server received', async () => {
  const {createWSClient} = await import('../createWSClient')
  const atmosphere = makeAtmosphere({authObj: {sub: 'user1'}})
  createWSClient(atmosphere)
  clientOptions.on.closed({code: 1006, reason: ''})
  expect(atmosphere.cancelReceivedMutations).toHaveBeenCalledTimes(1)
})

test.each([
  {hasCancelledMutations: true, refetchCount: 1},
  {hasCancelledMutations: false, refetchCount: 0}
])(
  'reconnecting to a newer server refetches $refetchCount times when hasCancelledMutations is $hasCancelledMutations',
  async ({hasCancelledMutations, refetchCount}) => {
    const {createWSClient} = await import('../createWSClient')
    const retry = jest.fn()
    const atmosphere = makeAtmosphere({authObj: {sub: 'user1'}, retries: new Set([retry])})
    createWSClient(atmosphere)
    await clientOptions.on.connected({}, {version: '15.16.0'}, false)
    clientOptions.on.closed({code: 1006, reason: ''})
    atmosphere.hasCancelledMutations = hasCancelledMutations
    await clientOptions.on.connected({}, {version: '15.17.0'}, true)
    expect(retry).toHaveBeenCalledTimes(refetchCount)
    expect(atmosphere.hasCancelledMutations).toBe(false)
  }
)

const openNewestSocket = async () => {
  const socket = mockSockets.at(-1)!
  socket.readyState = MockWebSocket.OPEN
  socket.onopen?.()
  await jest.advanceTimersByTimeAsync(0)
  socket.onmessage?.({data: JSON.stringify({type: 'connection_ack'})})
  await jest.advanceTimersByTimeAsync(0)
  return socket
}

test.each([
  {isDisposed: false, resentCount: 1},
  {isDisposed: true, resentCount: 0}
])(
  'graphql-ws sends an unanswered operation $resentCount times on the next socket when isDisposed is $isDisposed',
  async ({isDisposed, resentCount}) => {
    const {createClient} = await import('graphql-ws')
    // like createWSClient, it retries after the error event a dropped connection fires before it closes
    const client = createClient({
      url: 'wss://example.test',
      lazy: false,
      retryWait: async () => {},
      shouldRetry: () => true
    })
    const dispose = client.subscribe(
      {query: 'mutation { addComment }'},
      {next: () => {}, error: () => {}, complete: () => {}}
    )
    const firstSocket = await openNewestSocket()
    const firstSubscribes = firstSocket.sentMessages.filter(({type}) => type === 'subscribe')
    expect(firstSubscribes).toHaveLength(1)
    firstSocket.dropConnection()
    if (isDisposed) dispose()
    await jest.advanceTimersByTimeAsync(0)
    const secondSocket = await openNewestSocket()
    expect(mockSockets).toHaveLength(2)
    const resentSubscribes = secondSocket.sentMessages.filter(({type}) => type === 'subscribe')
    expect(resentSubscribes).toEqual(firstSubscribes.slice(0, resentCount))
    await client.dispose()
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
  const atmosphere = makeAtmosphere({authObj: {sub: 'user1'}})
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
