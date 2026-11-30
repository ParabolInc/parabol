import {isAsyncIterable} from '@envelop/core'
import type {
  ExecutionResult as IncrementalExecutionResult,
  MaybePromise
} from '@graphql-tools/utils'
import {type ExecutionResult, GraphQLError, type GraphQLErrorExtensions} from 'graphql'
import ms from 'ms'
import getPubSub from './getPubSub'
import getRedis from './getRedis'
import {Logger} from './Logger'

// graphql-ws sends a mutation again on the next socket until it gets the reply, even after a tab slept overnight
const RAN_TTL = ms('1d')
// the reply only helps a copy sent soon after, because a page that was away longer fetches what changed
const REPLY_TTL = ms('15m')
const MAX_WAIT_FOR_FIRST_RUN = ms('1m')
const RUNNING = '0'
const RAN = '1'
const SINGLE_REPLY = 'r'
const STREAMED_REPLY = 's'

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

interface ReplayKeys {
  ranKey: string
  replyKey: string
}

const getReplayKeys = (userId: string, operationId: string): ReplayKeys => {
  const compactId = Buffer.from(operationId.replaceAll('-', ''), 'hex').toString('base64url')
  return {
    ranKey: `mutationRan:${userId}:${compactId}`,
    replyKey: `mutationReply:${userId}:${compactId}`
  }
}

const conflict = (message: string): ExecutionResult => ({
  errors: [new GraphQLError(message, {extensions: {code: 'CONFLICT'}})]
})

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

const replay = (storedReply: string): MutationResult => {
  const storedPayloads: StoredPayload[] = JSON.parse(storedReply.slice(1))
  const results = storedPayloads.map(revivePayload)
  if (storedReply[0] !== STREAMED_REPLY) return results[0]!
  return (async function* () {
    yield* results
  })()
}

// the run is announced on its key's own channel, so a copy waiting on another server hears it at once
const store = ({ranKey, replyKey}: ReplayKeys, payloads: ExecutionResult[], isStream: boolean) =>
  getRedis()
    .pipeline()
    .set(
      replyKey,
      `${isStream ? STREAMED_REPLY : SINGLE_REPLY}${JSON.stringify(payloads)}`,
      'PX',
      REPLY_TTL
    )
    .set(ranKey, RAN, 'PX', RAN_TTL)
    .publish(ranKey, 'true')
    .exec()
    .catch(Logger.error)

// graphql-ws stops reading a @defer stream when its socket closes, sometimes before the first payload,
// so the stream is read here to its end for the copy that arrives on the next socket
const recordStream = (stream: AsyncIterable<ExecutionResult>, keys: ReplayKeys) => {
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
      await store(keys, payloads, true)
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

// a copy listens before it reads, so a reply stored in between is still found,
// and reads again at the deadline in case Redis dropped the announcement
const waitForFirstRun = async (ranKey: string) => {
  const runAnnouncement = await getPubSub().subscribe([ranKey])
  const giveUp = setTimeout(() => runAnnouncement.return(), MAX_WAIT_FOR_FIRST_RUN)
  try {
    const firstRunState = await getRedis().get(ranKey)
    if (firstRunState !== RUNNING) return firstRunState
    await runAnnouncement.next()
    return await getRedis().get(ranKey)
  } finally {
    clearTimeout(giveUp)
    await runAnnouncement.return()
  }
}

const runMutationOnce = async (
  userId: string,
  operationId: string,
  runMutation: () => MaybePromise<ExecutionResult | AsyncIterable<ExecutionResult>>
): Promise<MutationResult> => {
  const keys = getReplayKeys(userId, operationId)
  const redis = getRedis()
  const previous = await redis.set(keys.ranKey, RUNNING, 'PX', RAN_TTL, 'NX', 'GET')
  if (previous === null) {
    const result = await runMutation()
    if (isAsyncIterable(result)) return recordStream(result, keys)
    await store(keys, [result], false)
    return result
  }
  const firstRunState = previous === RUNNING ? await waitForFirstRun(keys.ranKey) : previous
  if (firstRunState === null) return runMutationOnce(userId, operationId, runMutation)
  if (firstRunState === RUNNING) {
    return conflict('Could not confirm that this change was saved. Refresh to check')
  }
  const storedReply = await redis.get(keys.replyKey)
  if (storedReply === null) return conflict('This change was already saved. Refresh to see it')
  return replay(storedReply)
}

export default runMutationOnce
