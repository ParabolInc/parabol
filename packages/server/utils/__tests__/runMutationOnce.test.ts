import {type ExecutionResult, GraphQLError} from 'graphql'
import getRedis from '../getRedis'
import runMutationOnce from '../runMutationOnce'

jest.mock('../getRedis', () => ({__esModule: true, default: jest.fn()}))

const mockGetRedis = getRedis as jest.MockedFunction<typeof getRedis>
const values = new Map<string, string>()
const set = jest.fn(async (key: string, value: string, ...options: (string | number)[]) => {
  const previous = values.get(key) ?? null
  if (!options.includes('NX') || previous === null) values.set(key, value)
  return options.includes('GET') ? previous : 'OK'
})
const get = jest.fn(async (key: string) => values.get(key) ?? null)

beforeEach(() => {
  jest.clearAllMocks()
  values.clear()
  mockGetRedis.mockReturnValue({set, get} as unknown as ReturnType<typeof getRedis>)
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

test('a stream that graphql-ws stops reading before its first payload is stored whole', async () => {
  const firstResult = await runMutationOnce('u1', 'op1', () => streamPayloads())
  if (!(Symbol.asyncIterator in firstResult)) throw new Error('expected a stream')
  await firstResult.return()
  await new Promise(setImmediate)
  const runAgain = jest.fn()
  const replayed = await readAll(await runMutationOnce('u1', 'op1', runAgain))
  expect(runAgain).not.toHaveBeenCalled()
  expect(toWire(replayed)).toEqual(deferredPayloads)
})

test('a replayed error keeps its message, path and code', async () => {
  const forbidden = {
    data: null,
    errors: [new GraphQLError('No', {path: ['addComment'], extensions: {code: 'FORBIDDEN'}})]
  }
  await runMutationOnce('u1', 'op1', () => forbidden)
  const replayed = await readAll(await runMutationOnce('u1', 'op1', jest.fn()))
  expect(replayed[0]?.errors?.[0]).toBeInstanceOf(GraphQLError)
  expect(toWire(replayed)).toEqual(toWire([forbidden]))
})

test('a copy that arrives while the first one runs waits for its reply', async () => {
  let finishFirstRun = (_result: ExecutionResult) => {}
  const firstReply = runMutationOnce(
    'u1',
    'op1',
    () => new Promise<ExecutionResult>((resolve) => (finishFirstRun = resolve))
  )
  await new Promise(setImmediate)
  const runAgain = jest.fn()
  const secondReply = runMutationOnce('u1', 'op1', runAgain)
  finishFirstRun({data: {addComment: {comment: {id: 'c1'}}}})
  expect(await secondReply).toEqual(await firstReply)
  expect(runAgain).not.toHaveBeenCalled()
})

test('a copy gives up waiting on a first run that never finishes', async () => {
  jest.useFakeTimers()
  void runMutationOnce('u1', 'op1', () => new Promise<ExecutionResult>(() => {}))
  await jest.advanceTimersByTimeAsync(0)
  const secondReply = runMutationOnce('u1', 'op1', jest.fn())
  await jest.advanceTimersByTimeAsync(60_000)
  const result = await secondReply
  jest.useRealTimers()
  expect(result).toMatchObject({errors: [{extensions: {code: 'CONFLICT'}}]})
})
