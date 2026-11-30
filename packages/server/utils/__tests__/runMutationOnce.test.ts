import {EventEmitter} from 'node:events'
import {type ExecutionResult, GraphQLError} from 'graphql'
import type Redis from 'ioredis'
import ms from 'ms'
import GraphQLRedisPubSub from '../GraphQLRedisPubSub'
import getPubSub from '../getPubSub'
import getRedis from '../getRedis'
import runMutationOnce from '../runMutationOnce'

jest.mock('../getRedis', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../getPubSub', () => ({__esModule: true, default: jest.fn()}))

const mockGetRedis = getRedis as jest.MockedFunction<typeof getRedis>
const mockGetPubSub = getPubSub as jest.MockedFunction<typeof getPubSub>
const OPERATION_ID = '9b2f1c7e-4a3d-4e8b-9f10-2c5d6e7f8a9b'
const RAN_KEY = 'mutationRan:u1:my8cfko9ToufECxdbn-Kmw'
const REPLY_KEY = 'mutationReply:u1:my8cfko9ToufECxdbn-Kmw'
const values = new Map<string, string>()
const set = jest.fn(async (key: string, value: string, ...options: (string | number)[]) => {
  const previous = values.get(key) ?? null
  if (!options.includes('NX') || previous === null) values.set(key, value)
  return options.includes('GET') ? previous : 'OK'
})
const get = jest.fn(async (key: string) => values.get(key) ?? null)
const subscriber = Object.assign(new EventEmitter(), {
  subscribe: jest.fn(async () => {}),
  unsubscribe: jest.fn(async () => {})
})
const pipeline = () => {
  const commands: (() => Promise<unknown>)[] = []
  const queue = {
    set: (...args: Parameters<typeof set>) => {
      commands.push(() => set(...args))
      return queue
    },
    publish: (channel: string, message: string) => {
      commands.push(async () => subscriber.emit('message', channel, message))
      return queue
    },
    exec: async () => {
      for (const command of commands) await command()
    }
  }
  return queue
}

beforeEach(() => {
  jest.clearAllMocks()
  values.clear()
  mockGetRedis.mockReturnValue({set, get, pipeline} as unknown as ReturnType<typeof getRedis>)
  mockGetPubSub.mockReturnValue(new GraphQLRedisPubSub({} as Redis, subscriber as unknown as Redis))
})

afterEach(() => {
  subscriber.removeAllListeners()
  jest.useRealTimers()
})

const readAll = async (result: ExecutionResult | AsyncIterable<ExecutionResult>) => {
  if (!(Symbol.asyncIterator in result)) return [result]
  const payloads: ExecutionResult[] = []
  for await (const payload of result) payloads.push(payload)
  return payloads
}

const toWire = (payloads: ExecutionResult[]) => JSON.parse(JSON.stringify(payloads))

const deferredPayloads = [
  {data: {addComment: {comment: {id: 'c1'}}}, hasNext: true},
  {incremental: [{data: {content: 'hello'}, path: ['addComment', 'comment']}], hasNext: false}
]

async function* streamPayloads() {
  yield* deferredPayloads
}

const reply = {data: {addComment: {comment: {id: 'c1'}}}}

test('a stream that graphql-ws stops reading before its first payload is stored whole', async () => {
  const firstResult = await runMutationOnce('u1', OPERATION_ID, () => streamPayloads())
  if (!(Symbol.asyncIterator in firstResult)) throw new Error('expected a stream')
  await firstResult.return()
  await new Promise(setImmediate)
  const runAgain = jest.fn()
  const replayed = await readAll(await runMutationOnce('u1', OPERATION_ID, runAgain))
  expect(runAgain).not.toHaveBeenCalled()
  expect(toWire(replayed)).toEqual(deferredPayloads)
})

test('a replayed error keeps its message, path and code', async () => {
  const forbidden = {
    data: null,
    errors: [new GraphQLError('No', {path: ['addComment'], extensions: {code: 'FORBIDDEN'}})]
  }
  await runMutationOnce('u1', OPERATION_ID, () => forbidden)
  const replayed = await readAll(await runMutationOnce('u1', OPERATION_ID, jest.fn()))
  expect(replayed[0]?.errors?.[0]).toBeInstanceOf(GraphQLError)
  expect(toWire(replayed)).toEqual(toWire([forbidden]))
})

test('a copy that arrives while the first one runs gets its reply the moment it is stored', async () => {
  jest.useFakeTimers({doNotFake: ['setImmediate']})
  let finishFirstRun = (_result: ExecutionResult) => {}
  const firstReply = runMutationOnce(
    'u1',
    OPERATION_ID,
    () => new Promise<ExecutionResult>((resolve) => (finishFirstRun = resolve))
  )
  await new Promise(setImmediate)
  const runAgain = jest.fn()
  const secondReply = runMutationOnce('u1', OPERATION_ID, runAgain)
  await new Promise(setImmediate)
  expect(subscriber.subscribe).toHaveBeenCalledWith(RAN_KEY)
  finishFirstRun(reply)
  expect(await secondReply).toEqual(await firstReply)
  expect(runAgain).not.toHaveBeenCalled()
  expect(subscriber.unsubscribe).toHaveBeenCalledWith(RAN_KEY)
})

test('a copy reads the stored reply at the deadline when the announcement never came', async () => {
  jest.useFakeTimers()
  void runMutationOnce('u1', OPERATION_ID, () => new Promise<ExecutionResult>(() => {}))
  await jest.advanceTimersByTimeAsync(0)
  const secondReply = runMutationOnce('u1', OPERATION_ID, jest.fn())
  await jest.advanceTimersByTimeAsync(0)
  values.set(REPLY_KEY, `r${JSON.stringify([reply])}`)
  values.set(RAN_KEY, '1')
  await jest.advanceTimersByTimeAsync(60_000)
  expect(await secondReply).toEqual(reply)
})

test('a copy gives up waiting on a first run that never finishes', async () => {
  jest.useFakeTimers()
  void runMutationOnce('u1', OPERATION_ID, () => new Promise<ExecutionResult>(() => {}))
  await jest.advanceTimersByTimeAsync(0)
  const secondReply = runMutationOnce('u1', OPERATION_ID, jest.fn())
  await jest.advanceTimersByTimeAsync(60_000)
  expect(await secondReply).toMatchObject({errors: [{extensions: {code: 'CONFLICT'}}]})
  expect(subscriber.unsubscribe).toHaveBeenCalledWith(RAN_KEY)
})

test('the reply is kept for 15 minutes and the run is remembered for a day', async () => {
  await runMutationOnce('u1', OPERATION_ID, () => reply)
  expect(set).toHaveBeenCalledWith(REPLY_KEY, `r${JSON.stringify([reply])}`, 'PX', ms('15m'))
  expect(set).toHaveBeenLastCalledWith(RAN_KEY, '1', 'PX', ms('1d'))
})

test('a copy sent after its reply expired is told the change was saved, without running it again', async () => {
  await runMutationOnce('u1', OPERATION_ID, () => reply)
  values.delete(REPLY_KEY)
  const runAgain = jest.fn()
  const lateReply = await runMutationOnce('u1', OPERATION_ID, runAgain)
  expect(runAgain).not.toHaveBeenCalled()
  expect(lateReply).toMatchObject({
    errors: [
      {message: 'This change was already saved. Refresh to see it', extensions: {code: 'CONFLICT'}}
    ]
  })
})
