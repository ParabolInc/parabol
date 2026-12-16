import {unexpectedGraphQLErrors} from '../../metricsHandler'
import countUnexpectedGraphQLError from '../countUnexpectedGraphQLError'

const mockErrorCountsByKey = new Map<string, number>()
let mockRedisAnswer: 'counts' | 'failure' | 'nothing' = 'counts'

jest.mock('../getRedis', () => ({
  __esModule: true,
  default: () => ({
    multi: () => {
      const replies: (() => [null, number])[] = []
      const transaction = {
        incr: (key: string) => {
          replies.push(() => {
            const errorCount = (mockErrorCountsByKey.get(key) ?? 0) + 1
            mockErrorCountsByKey.set(key, errorCount)
            return [null, errorCount]
          })
          return transaction
        },
        expire: () => {
          replies.push(() => [null, 1])
          return transaction
        },
        exec: () => {
          if (mockRedisAnswer === 'failure')
            return Promise.reject(new Error('Connection is closed.'))
          if (mockRedisAnswer === 'nothing') return new Promise(() => {})
          return Promise.resolve(replies.map((reply) => reply()))
        }
      }
      return transaction
    }
  })
}))

const countMutations = async () =>
  (await unexpectedGraphQLErrors.get()).values.find(
    ({labels}) => labels.operation_type === 'mutation'
  )?.value ?? 0

const countedErrorsFrom = async (callers: {userId?: string; ip?: string}[]) => {
  const before = await countMutations()
  for (const caller of callers) {
    await countUnexpectedGraphQLError({...caller, operationKind: 'mutation'})
  }
  return (await countMutations()) - before
}

const repeat = <T>(times: number, makeCaller: (idx: number) => T) =>
  Array.from({length: times}, (_, idx) => makeCaller(idx))

beforeEach(() => {
  mockErrorCountsByKey.clear()
  mockRedisAnswer = 'counts'
})

afterEach(() => {
  jest.restoreAllMocks()
})

test('one user counts one error every 20 minutes, whichever IP they use', async () => {
  const counted = await countedErrorsFrom(
    repeat(10, (idx) => ({userId: 'u1', ip: `10.0.0.${idx}`}))
  )
  expect(counted).toBe(1)
})

test('one IP counts one error every 20 minutes, whichever account it uses', async () => {
  const counted = await countedErrorsFrom(
    repeat(10, (idx) => ({userId: `u${idx}`, ip: '10.0.0.1'}))
  )
  expect(counted).toBe(1)
})

test('another caller still counts after one reaches the cap', async () => {
  await countedErrorsFrom(repeat(10, () => ({userId: 'u1', ip: '10.0.0.1'})))
  expect(await countedErrorsFrom([{userId: 'u2', ip: '10.0.0.2'}])).toBe(1)
})

test('a caller counts again 20 minutes later', async () => {
  const now = Date.now()
  await countedErrorsFrom(repeat(10, () => ({userId: 'u1', ip: '10.0.0.1'})))
  jest.spyOn(Date, 'now').mockReturnValue(now + 20 * 60_000)
  expect(await countedErrorsFrom([{userId: 'u1', ip: '10.0.0.1'}])).toBe(1)
})

test('an operation the server runs itself always counts', async () => {
  expect(await countedErrorsFrom(repeat(10, () => ({userId: 'scheduler'})))).toBe(10)
})

test('every error counts while Redis fails or does not answer', async () => {
  mockRedisAnswer = 'failure'
  expect(await countedErrorsFrom(repeat(5, () => ({userId: 'u1', ip: '10.0.0.1'})))).toBe(5)
  mockRedisAnswer = 'nothing'
  expect(await countedErrorsFrom([{userId: 'u1', ip: '10.0.0.1'}])).toBe(1)
})
