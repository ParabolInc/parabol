import type {Extra} from 'graphql-ws/use/uWebSockets'
import {activeClients} from '../../activeClients'
import type {InternalContext} from '../../graphql/graphql'
import {broadcastSubscription} from '../../graphql/public/broadcastSubscription'
import {revalidateGraphQLSockets, revalidateNewGraphQLSocket} from '../../revalidateGraphQLSockets'
import {Logger} from '../Logger'
import SubscriptionIterator from '../SubscriptionIterator'

const mockGetActiveTeamIds = jest.fn<Promise<string[]>, [string]>()
jest.mock('../../postgres/queries/getActiveTeamIds', () => ({
  __esModule: true,
  default: (userId: string) => mockGetActiveTeamIds(userId)
}))

const SERVICE_RESTART = 1012

// a client picks its own Sec-WebSocket-Key, so two sockets can share one
const makeSocket = (viewerId: string) => ({
  viewerId,
  socketId: 'sharedSocketKey',
  authToken: {sub: viewerId, tms: ['lostTeam', 'keptTeam'], rol: null, jti: 'session1', iat: 1000},
  dataLoaders: {} as Record<string, unknown>,
  resubscribe: {} as Record<string, () => Promise<void>>,
  eventIterators: new Set<SubscriptionIterator>(),
  onIdle: undefined as (() => void) | undefined,
  socket: {upgradeStartedAt: performance.now(), closed: undefined, end: jest.fn()}
})

const connect = (socket: ReturnType<typeof makeSocket>) => {
  activeClients.add(socket as unknown as Extra)
  return socket as typeof socket & Extra
}

const listen = (socket: ReturnType<typeof makeSocket>) => {
  const iterator = new SubscriptionIterator({})
  const context = {eventIterators: socket.eventIterators, socketId: socket.socketId}
  return {
    iterator,
    subscription: broadcastSubscription(iterator, context as unknown as InternalContext)
  }
}

beforeEach(() => {
  jest.useFakeTimers()
  mockGetActiveTeamIds.mockResolvedValue(['keptTeam'])
  jest.spyOn(Logger, 'error').mockImplementation(() => undefined)
})

afterEach(async () => {
  // runs the restarts that are left and forgets every change a connecting socket could still miss
  await jest.advanceTimersByTimeAsync(60_000)
  jest.useRealTimers()
  activeClients.clear()
})

test('an ended session closes every socket of its person a second later, once its running operations finish', async () => {
  const busySocket = makeSocket('signedOutUser')
  busySocket.dataLoaders = {runningMutation: {}}
  connect(busySocket)
  const idleSocket = connect(makeSocket('signedOutUser'))
  const otherPersonSocket = connect(makeSocket('otherUser'))

  await revalidateGraphQLSockets(['signedOutUser'], true)
  await jest.advanceTimersByTimeAsync(999)
  expect(idleSocket.socket.end).not.toHaveBeenCalled()
  await jest.advanceTimersByTimeAsync(1)
  expect(idleSocket.socket.end).toHaveBeenCalledWith(SERVICE_RESTART, 'Session changed')
  expect(busySocket.socket.end).not.toHaveBeenCalled()

  busySocket.dataLoaders = {}
  busySocket.onIdle!()
  await jest.advanceTimersByTimeAsync(0)
  expect(busySocket.socket.end).toHaveBeenCalledWith(SERVICE_RESTART, 'Session changed')
  expect(otherPersonSocket.socket.end).not.toHaveBeenCalled()
  expect(mockGetActiveTeamIds).not.toHaveBeenCalled()
})

test('lost access replaces only the teams of every socket of its person and restarts each subscription a second later', async () => {
  const socket = connect(makeSocket('removedUser'))
  const sameKeySocket = connect(makeSocket('removedUser'))
  const resubscribe = jest.fn(async () => {})
  socket.resubscribe = {subscription1: resubscribe}

  await revalidateGraphQLSockets(['removedUser'], false)
  expect(socket.authToken).toEqual({
    sub: 'removedUser',
    tms: ['keptTeam'],
    rol: null,
    jti: 'session1',
    iat: 1000
  })
  expect(sameKeySocket.authToken.tms).toEqual(['keptTeam'])
  await jest.advanceTimersByTimeAsync(999)
  expect(resubscribe).not.toHaveBeenCalled()
  await jest.advanceTimersByTimeAsync(1)
  expect(resubscribe).toHaveBeenCalledTimes(1)
  expect(socket.socket.end).not.toHaveBeenCalled()
  expect(sameKeySocket.socket.end).not.toHaveBeenCalled()
})

test('two changes close together restart the subscriptions twice', async () => {
  const socket = connect(makeSocket('removedUser'))
  const resubscribe = jest.fn(async () => {})
  socket.resubscribe = {subscription1: resubscribe}

  await revalidateGraphQLSockets(['removedUser'], false)
  await jest.advanceTimersByTimeAsync(10)
  await revalidateGraphQLSockets(['removedUser'], false)
  await jest.advanceTimersByTimeAsync(1000)
  expect(resubscribe).toHaveBeenCalledTimes(2)
})

test('a restart starts every subscription graphql-ws knows again, then ends every one the socket was listening with', async () => {
  const socket = connect(makeSocket('removedUser'))
  const knownSubscription = listen(socket)
  // a client that completes a subscription as it starts and then reuses its id leaves graphql-ws knowing only one
  const lostSubscription = listen(socket)
  const steps: string[] = []
  socket.resubscribe = {
    reusedId: async () => {
      steps.push('restart known')
    }
  }
  jest.spyOn(knownSubscription.iterator, 'return').mockImplementation(async () => {
    steps.push('end known')
    return {done: true as const, value: undefined}
  })

  await revalidateGraphQLSockets(['removedUser'], false)
  await jest.advanceTimersByTimeAsync(1000)
  expect(steps).toEqual(['restart known', 'end known'])
  expect(await lostSubscription.subscription.next()).toEqual({done: true, value: undefined})
  expect(socket.eventIterators.has(lostSubscription.iterator)).toBe(false)
})

test('only the latest read of the teams is applied', async () => {
  const socket = connect(makeSocket('removedUser'))
  let finishEarlierRead: (teamIds: string[]) => void = () => undefined
  mockGetActiveTeamIds
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishEarlierRead = resolve
        })
    )
    .mockResolvedValueOnce(['keptTeam'])

  const earlierRevalidation = revalidateGraphQLSockets(['removedUser'], false)
  await revalidateGraphQLSockets(['removedUser'], false)
  finishEarlierRead(['lostTeam', 'keptTeam'])
  await earlierRevalidation
  expect(socket.authToken.tms).toEqual(['keptTeam'])
})

test('a socket whose teams cannot be read closes once idle', async () => {
  const socket = connect(makeSocket('removedUser'))
  mockGetActiveTeamIds.mockRejectedValue(new Error('read failed'))

  await revalidateGraphQLSockets(['removedUser'], false)
  expect(socket.socket.end).toHaveBeenCalledWith(SERVICE_RESTART, 'Access changed')
})

test('a socket that started connecting before its person lost a team gets the change once it connects', async () => {
  const connectingSocket = makeSocket('removedUser')
  await jest.advanceTimersByTimeAsync(100)
  await revalidateGraphQLSockets(['removedUser'], false)
  await jest.advanceTimersByTimeAsync(100)
  const laterSocket = makeSocket('removedUser')
  await jest.advanceTimersByTimeAsync(2000)

  await revalidateNewGraphQLSocket(connect(connectingSocket))
  await revalidateNewGraphQLSocket(connect(laterSocket))
  expect(connectingSocket.authToken.tms).toEqual(['keptTeam'])
  expect(laterSocket.authToken.tms).toEqual(['lostTeam', 'keptTeam'])
  expect(mockGetActiveTeamIds).toHaveBeenCalledTimes(1)
})

test('a socket that started connecting before its session ended closes a second after it connects', async () => {
  const connectingSocket = makeSocket('signedOutUser')
  await jest.advanceTimersByTimeAsync(100)
  await revalidateGraphQLSockets(['signedOutUser'], true)
  await jest.advanceTimersByTimeAsync(2000)

  await revalidateNewGraphQLSocket(connect(connectingSocket))
  expect(connectingSocket.socket.end).not.toHaveBeenCalled()
  await jest.advanceTimersByTimeAsync(1000)
  expect(connectingSocket.socket.end).toHaveBeenCalledWith(SERVICE_RESTART, 'Session changed')
})
