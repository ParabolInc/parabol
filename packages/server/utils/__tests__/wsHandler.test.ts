import type {ExecutionArgs, ExecutionResult} from 'graphql'
import {parse} from 'graphql'
import type {Extra} from 'graphql-ws/use/uWebSockets'
import type {InternalContext} from '../../graphql/graphql'
import {broadcastSubscription} from '../../graphql/public/broadcastSubscription'
import {revalidateGraphQLSockets} from '../../revalidateGraphQLSockets'
import {wsHandler} from '../../wsHandler'
import SubscriptionIterator from '../SubscriptionIterator'

const mockExecute = jest.fn<Promise<ExecutionResult>, [ExecutionArgs]>()
const mockSubscribe = jest.fn<Promise<AsyncIterableIterator<unknown>>, [ExecutionArgs]>()
jest.mock('../../yoga', () => ({
  extractPersistedOperationId: ({docId}: {docId: string}) => docId,
  getPersistedOperation: async (docId: string) =>
    docId.startsWith('s')
      ? 'subscription TeamEvents { teamSubscription { fieldName } }'
      : 'query Viewer { viewer { id } }',
  yoga: {
    getEnveloped: () => ({
      parse: (query: string) => parse(query),
      execute: (args: ExecutionArgs) => mockExecute(args),
      subscribe: (args: ExecutionArgs) => mockSubscribe(args),
      contextFactory: async () => ({})
    })
  }
}))

const mockGetActiveTeamIds = jest.fn<Promise<string[]>, [string]>()
jest.mock('../getActiveTeamIds', () => ({
  getActiveTeamIds: (userId: string) => mockGetActiveTeamIds(userId)
}))

const mockCheckBlacklistJWT = jest.fn<Promise<boolean>, []>()
jest.mock('../checkBlacklistJWT', () => ({
  __esModule: true,
  default: () => mockCheckBlacklistJWT()
}))

// the person has other sockets open, so connecting and closing this one tells nobody
jest.mock('../getUserSocketCount', () => ({getUserSocketCount: async () => 1}))

type GraphQLSocket = Parameters<NonNullable<typeof wsHandler.open>>[0]
type SocketMessage = {type: string; id?: string; payload?: {ackId?: string}}
interface SubscriptionStart {
  teamIds: string[]
  iterator: SubscriptionIterator
  eventIterators: Set<SubscriptionIterator>
}

const VIEWER_ID = 'removedUser'

const openSockets = new Set<GraphQLSocket>()
let subscriptionStarts: SubscriptionStart[] = []
// the starts wait for it before they listen, like one slowed by its Redis SUBSCRIBE
let startsHeldUntil: Promise<void> | undefined

const receive = (socket: GraphQLSocket, message: object) =>
  wsHandler.message!(
    socket,
    new TextEncoder().encode(JSON.stringify(message)).buffer as ArrayBuffer,
    false
  )

const openSocket = async () => {
  const messages: SocketMessage[] = []
  const socket = {
    ip: '127.0.0.1',
    upgradeStartedAt: performance.now(),
    authToken: {
      sub: VIEWER_ID,
      tms: ['lostTeam', 'keptTeam'],
      rol: null,
      iat: 1000,
      jti: 'session1'
    },
    user: {id: VIEWER_ID, inactive: false, lastSeenAt: new Date(), email: 'removed@example.com'},
    persistedRequest: {
      method: 'GET',
      url: '/',
      query: '',
      headers: {'sec-websocket-protocol': 'graphql-transport-ws', 'sec-websocket-key': 'socketKey'}
    },
    send: (message: string) => {
      messages.push(JSON.parse(message))
      return 1
    },
    ping: () => 1,
    end: () => {},
    close: () => {}
  } as unknown as GraphQLSocket
  openSockets.add(socket)
  wsHandler.open!(socket)
  await receive(socket, {type: 'connection_init'})
  return {socket, messages}
}

// graphql-ws handles a subscribe message until the subscription ends, so nothing waits for it
const subscribe = (socket: GraphQLSocket, id: string) => {
  void receive(socket, {
    type: 'subscribe',
    id,
    payload: {query: '', docId: 'sTeamEvents', extensions: {ackId: id}}
  })
}

// the next subscription pulls an event it is still sending, like one waiting on its dataloader, so ending it takes effect after that
const holdNextEvent = () => {
  let sendEvent = () => {}
  mockSubscribe.mockImplementationOnce(async () => {
    const eventSent = new Promise<void>((resolve) => {
      sendEvent = resolve
    })
    const eventStream: AsyncIterableIterator<unknown> = {
      next: async () => {
        await eventSent
        return {done: true, value: undefined}
      },
      return: async () => ({done: true, value: undefined}),
      throw: async () => ({done: true, value: undefined}),
      [Symbol.asyncIterator]: () => eventStream
    }
    return eventStream
  })
  return () => sendEvent()
}

// runs every pending promise callback without firing a timer, so a restart stays a tick away from starting again
const settlePromises = async () => {
  for (let i = 0; i < 100; i++) await Promise.resolve()
}

const restartsUnderWay = (socket: GraphQLSocket) =>
  (socket as Extra['socket']).subscriptionRestarts?.size ?? 0

const holdStarts = () => {
  let releaseStarts = () => {}
  startsHeldUntil = new Promise((resolve) => {
    releaseStarts = resolve
  })
  return releaseStarts
}

const teamIdsListening = () =>
  subscriptionStarts
    .filter(({iterator, eventIterators}) => eventIterators.has(iterator))
    .map(({teamIds}) => teamIds)

beforeEach(() => {
  jest.useFakeTimers()
  subscriptionStarts = []
  startsHeldUntil = undefined
  mockGetActiveTeamIds.mockResolvedValue(['keptTeam'])
  mockCheckBlacklistJWT.mockResolvedValue(false)
  // a query that is still running when each test ends
  mockExecute.mockReturnValue(new Promise(() => {}))
  mockSubscribe.mockImplementation(async ({contextValue}) => {
    const context = contextValue as InternalContext
    // like teamSubscription, it reads the teams of the token the subscription started with
    const teamIds = context.authToken.tms
    await startsHeldUntil
    const iterator = new SubscriptionIterator({})
    subscriptionStarts.push({teamIds, iterator, eventIterators: context.eventIterators!})
    return broadcastSubscription(iterator, context)
  })
})

afterEach(async () => {
  openSockets.forEach((socket) => wsHandler.close!(socket, 1000, new ArrayBuffer(0)))
  openSockets.clear()
  // lets each closed socket finish disconnecting, and forgets every change a connecting socket could still miss
  await jest.advanceTimersByTimeAsync(60_000)
  jest.useRealTimers()
})

test('a subscription that is still starting when its socket loses a team listens without the team', async () => {
  const {socket, messages} = await openSocket()
  const releaseStarts = holdStarts()
  subscribe(socket, 'teamEvents')

  await revalidateGraphQLSockets([VIEWER_ID], false)
  // the restart a second later runs while the subscription is still starting
  await jest.advanceTimersByTimeAsync(1000)
  releaseStarts()
  await jest.advanceTimersByTimeAsync(10)

  expect(subscriptionStarts.map(({teamIds}) => teamIds)).toEqual([
    ['lostTeam', 'keptTeam'],
    ['keptTeam']
  ])
  expect(teamIdsListening()).toEqual([['keptTeam']])
  // the client hears once that it listens, from the start with the current teams, and never that it ended
  const acknowledgements = messages.filter(
    ({type, payload}) => type === 'ping' && payload?.ackId === 'teamEvents'
  )
  expect(acknowledgements).toHaveLength(1)
  expect(messages.filter(({type}) => type === 'complete')).toEqual([])
})

test('a restart while the subscription is still sending an event starts it again once the event is sent, and the client never hears it ended', async () => {
  const {socket, messages} = await openSocket()
  const sendEvent = holdNextEvent()
  subscribe(socket, 'teamEvents')
  await jest.advanceTimersByTimeAsync(10)

  await revalidateGraphQLSockets([VIEWER_ID], false)
  await jest.advanceTimersByTimeAsync(1000)
  await jest.advanceTimersByTimeAsync(10)
  // while it waits, the client's keep-alive ping and its complete for another operation leave the restart going
  await receive(socket, {type: 'complete', id: 'otherOperation'})
  await receive(socket, {type: 'ping'})
  sendEvent()
  await jest.advanceTimersByTimeAsync(10)

  expect(messages.filter(({type}) => type === 'complete')).toEqual([])
  const acknowledgements = messages.filter(
    ({type, payload}) => type === 'ping' && payload?.ackId === 'teamEvents'
  )
  expect(acknowledgements).toHaveLength(2)
  expect(teamIdsListening()).toEqual([['keptTeam']])
  expect(restartsUnderWay(socket)).toBe(0)
})

test('a subscription the client completes while a restart waits for its event is not started again', async () => {
  const {socket, messages} = await openSocket()
  const sendEvent = holdNextEvent()
  subscribe(socket, 'teamEvents')
  await jest.advanceTimersByTimeAsync(10)

  await revalidateGraphQLSockets([VIEWER_ID], false)
  await jest.advanceTimersByTimeAsync(1010)
  await receive(socket, {type: 'complete', id: 'teamEvents'})
  sendEvent()
  await jest.advanceTimersByTimeAsync(10)

  expect(subscriptionStarts).toEqual([])
  const acknowledgements = messages.filter(
    ({type, payload}) => type === 'ping' && payload?.ackId === 'teamEvents'
  )
  expect(acknowledgements).toHaveLength(1)
  expect(restartsUnderWay(socket)).toBe(0)
})

test('a subscription the client completes after its event is sent, as the restart waits to start it again, is not started again', async () => {
  const {socket, messages} = await openSocket()
  const sendEvent = holdNextEvent()
  subscribe(socket, 'teamEvents')
  await jest.advanceTimersByTimeAsync(10)

  await revalidateGraphQLSockets([VIEWER_ID], false)
  await jest.advanceTimersByTimeAsync(1010)
  sendEvent()
  await settlePromises()
  await receive(socket, {type: 'complete', id: 'teamEvents'})
  await jest.advanceTimersByTimeAsync(10)

  expect(subscriptionStarts).toEqual([])
  const acknowledgements = messages.filter(
    ({type, payload}) => type === 'ping' && payload?.ackId === 'teamEvents'
  )
  expect(acknowledgements).toHaveLength(1)
  expect(restartsUnderWay(socket)).toBe(0)
})

test('a subscription whose event fails while a restart waits for it is not started again, because the client heard it ended', async () => {
  const {socket, messages} = await openSocket()
  let failEvent = () => {}
  mockSubscribe.mockImplementationOnce(async () => {
    const eventFailed = new Promise<void>((resolve) => {
      failEvent = resolve
    })
    const eventStream: AsyncIterableIterator<unknown> = {
      next: async () => {
        await eventFailed
        throw new Error('Event could not be read')
      },
      return: async () => ({done: true, value: undefined}),
      throw: async () => ({done: true, value: undefined}),
      [Symbol.asyncIterator]: () => eventStream
    }
    return eventStream
  })
  subscribe(socket, 'teamEvents')
  await jest.advanceTimersByTimeAsync(10)

  await revalidateGraphQLSockets([VIEWER_ID], false)
  await jest.advanceTimersByTimeAsync(1010)
  failEvent()
  await jest.advanceTimersByTimeAsync(10)

  expect(messages.filter(({type, id}) => type === 'error' && id === 'teamEvents')).toHaveLength(1)
  const acknowledgements = messages.filter(
    ({type, payload}) => type === 'ping' && payload?.ackId === 'teamEvents'
  )
  expect(acknowledgements).toHaveLength(1)
  expect(subscriptionStarts).toEqual([])
  expect(restartsUnderWay(socket)).toBe(0)
})

test('a subscription id used again while both starts outlast a lost team leaves one subscription, without the team', async () => {
  const {socket} = await openSocket()
  const releaseStarts = holdStarts()
  // completed as it starts, then started again under the same id
  subscribe(socket, 'reusedId')
  void receive(socket, {type: 'complete', id: 'reusedId'})
  subscribe(socket, 'reusedId')

  await revalidateGraphQLSockets([VIEWER_ID], false)
  await jest.advanceTimersByTimeAsync(1000)
  releaseStarts()
  await jest.advanceTimersByTimeAsync(10)

  expect(subscriptionStarts.map(({teamIds}) => teamIds)).toEqual([
    ['lostTeam', 'keptTeam'],
    ['lostTeam', 'keptTeam'],
    ['keptTeam']
  ])
  expect(teamIdsListening()).toEqual([['keptTeam']])
})

test('a subscription started under the id of a query that is still running listens without a team lost as it starts', async () => {
  const {socket} = await openSocket()
  const releaseStarts = holdStarts()
  // the query is completed while it runs, and its id is used again for the subscription
  void receive(socket, {type: 'subscribe', id: 'sharedId', payload: {query: '', docId: 'qViewer'}})
  void receive(socket, {type: 'complete', id: 'sharedId'})
  subscribe(socket, 'sharedId')

  await revalidateGraphQLSockets([VIEWER_ID], false)
  await jest.advanceTimersByTimeAsync(1000)
  releaseStarts()
  await jest.advanceTimersByTimeAsync(10)

  expect(subscriptionStarts.map(({teamIds}) => teamIds)).toEqual([
    ['lostTeam', 'keptTeam'],
    ['keptTeam']
  ])
  expect(teamIdsListening()).toEqual([['keptTeam']])
})

test('a socket whose session ended is told so, and never sent the new token an AuthTokenPayload carries', async () => {
  const {socket, messages} = await openSocket()
  const end = jest.spyOn(socket, 'end')
  mockCheckBlacklistJWT.mockResolvedValue(true)
  mockSubscribe.mockImplementationOnce(async () => {
    const tokenEvent = {
      data: {
        notificationSubscription: {
          fieldName: 'AuthTokenPayload',
          AuthTokenPayload: {id: 'newSessionToken'}
        }
      }
    }
    let isTokenEventSent = false
    const eventStream: AsyncIterableIterator<unknown> = {
      next: async () => {
        if (isTokenEventSent) return new Promise(() => {})
        isTokenEventSent = true
        return {done: false, value: tokenEvent}
      },
      return: async () => ({done: true, value: undefined}),
      throw: async () => ({done: true, value: undefined}),
      [Symbol.asyncIterator]: () => eventStream
    }
    return eventStream
  })
  void receive(socket, {
    type: 'subscribe',
    id: 'notifications',
    payload: {query: '', docId: 'sNotificationEvents', extensions: {ackId: 'notifications'}}
  })
  await jest.advanceTimersByTimeAsync(10)

  expect(JSON.stringify(messages)).not.toContain('newSessionToken')
  expect(messages).toContainEqual({
    id: 'notifications',
    type: 'error',
    payload: [{message: 'Session invalidated', extensions: {code: 'SESSION_INVALIDATED'}}]
  })
  expect(end).toHaveBeenCalledWith(4403, 'Session invalidated')
})
