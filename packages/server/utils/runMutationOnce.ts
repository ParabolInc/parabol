import {isAsyncIterable} from '@envelop/core'
import type {
  ExecutionResult as IncrementalExecutionResult,
  MaybePromise
} from '@graphql-tools/utils'
import {type ExecutionResult, GraphQLError, type GraphQLErrorExtensions} from 'graphql'
import ms from 'ms'
import sleep from '../../client/utils/sleep'
import getRedis from './getRedis'
import {Logger} from './Logger'

// graphql-ws sends a mutation again on the next socket until it gets the reply, even after a tab slept overnight
const REPLAY_TTL = ms('1d')
const MAX_WAIT_FOR_FIRST_RUN = ms('1m')
const POLL_INTERVAL = 100
const RUNNING = 'running'

type MutationResult = ExecutionResult | AsyncGenerator<ExecutionResult, void, void>

interface StoredError {
  message: string
  path?: (string | number)[]
  extensions?: GraphQLErrorExtensions
}

type StoredPayload = Omit<IncrementalExecutionResult, 'errors' | 'incremental'> & {
  errors?: StoredError[]
  incremental?: StoredPayload[]
}

interface StoredMutation {
  payloads: StoredPayload[]
  isStream: boolean
}

const reviveError = ({message, path, extensions}: StoredError) =>
  new GraphQLError(message, {
    path,
    extensions: extensions && {...extensions, code: extensions.code}
  })

const revivePayload = ({
  errors,
  incremental,
  ...payload
}: StoredPayload): IncrementalExecutionResult => ({
  ...payload,
  ...(errors && {errors: errors.map(reviveError)}),
  ...(incremental && {incremental: incremental.map(revivePayload)})
})

const replay = ({payloads, isStream}: StoredMutation): MutationResult => {
  const results = payloads.map(revivePayload)
  if (!isStream) return results[0]!
  return (async function* () {
    yield* results
  })()
}

const store = (key: string, payloads: ExecutionResult[], isStream: boolean) =>
  getRedis().set(key, JSON.stringify({payloads, isStream}), 'PX', REPLAY_TTL).catch(Logger.error)

// graphql-ws stops reading a @defer stream when its socket closes, sometimes before the first payload,
// so the stream is read here to its end for the copy that arrives on the next socket
const recordStream = (stream: AsyncIterable<ExecutionResult>, key: string) => {
  const payloads: ExecutionResult[] = []
  let isRead = false
  let wakeSender = () => {}
  const reading = (async () => {
    try {
      for await (const payload of stream) {
        payloads.push(payload)
        wakeSender()
      }
    } finally {
      isRead = true
      wakeSender()
      await store(key, payloads, true)
    }
  })()
  reading.catch(Logger.error)
  return (async function* () {
    let sentCount = 0
    while (sentCount < payloads.length || !isRead) {
      if (sentCount < payloads.length) {
        yield payloads[sentCount++]!
      } else {
        await new Promise<void>((resolve) => {
          wakeSender = resolve
        })
      }
    }
    await reading
  })()
}

const waitForFirstRun = async (key: string) => {
  const giveUpAt = Date.now() + MAX_WAIT_FOR_FIRST_RUN
  while (Date.now() < giveUpAt) {
    await sleep(POLL_INTERVAL)
    const stored = await getRedis().get(key)
    if (stored !== RUNNING) return stored
  }
  return RUNNING
}

const runMutationOnce = async (
  userId: string,
  operationId: string,
  runMutation: () => MaybePromise<ExecutionResult | AsyncIterable<ExecutionResult>>
): Promise<MutationResult> => {
  const key = `mutationReplay:${userId}:${operationId}`
  const previous = await getRedis().set(key, RUNNING, 'PX', REPLAY_TTL, 'NX', 'GET')
  if (previous === null) {
    const result = await runMutation()
    if (isAsyncIterable(result)) return recordStream(result, key)
    await store(key, [result], false)
    return result
  }
  const stored = previous === RUNNING ? await waitForFirstRun(key) : previous
  if (stored === null) return runMutationOnce(userId, operationId, runMutation)
  if (stored === RUNNING) {
    return {
      errors: [
        new GraphQLError('Could not confirm that this change was saved. Refresh to check', {
          extensions: {code: 'CONFLICT'}
        })
      ]
    }
  }
  const storedMutation: StoredMutation = JSON.parse(stored)
  return replay(storedMutation)
}

export default runMutationOnce
