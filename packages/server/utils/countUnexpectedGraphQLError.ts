import {unexpectedGraphQLErrors} from '../metricsHandler'
import getRedis, {type RedisPipelineResponse} from './getRedis'
import type {RequestLogContext} from './requestLogContext'

// An outage fails for many people, so it still burns the availability SLO, but one account or IP
// probing the API can't page on-call: at the quietest hour paging takes 18 errors in 1h or 46 in 6h,
// and one caller adds at most 4 in any hour and 19 in any 6 hours. Short buckets keep an ongoing
// outage counting in every 30 minute window, so its alert stays open
const COUNTED_ERRORS_PER_CALLER_PER_BUCKET = 1
const BUCKET_MS = 20 * 60_000
const REDIS_TIMEOUT_MS = 1000

const isCallerWithinErrorCap = async (callerKeys: string[]) => {
  const bucket = Math.floor(Date.now() / BUCKET_MS)
  const transaction = getRedis().multi()
  for (const callerKey of callerKeys) {
    const redisKey = `sloErrors:${callerKey}:${bucket}`
    transaction.incr(redisKey).expire(redisKey, BUCKET_MS / 1000)
  }
  const results = (await transaction.exec()) as RedisPipelineResponse<number>[] | null
  if (!results) return true
  return callerKeys.every((_, idx) => {
    const [error, errorCount] = results[idx * 2]!
    return !!error || errorCount <= COUNTED_ERRORS_PER_CALLER_PER_BUCKET
  })
}

// When Redis fails or is slow, count the error rather than lose an outage
const isWithinErrorCapOrUnknown = async (callerKeys: string[]) => {
  let timeoutId: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<boolean>((resolve) => {
    timeoutId = setTimeout(() => resolve(true), REDIS_TIMEOUT_MS)
  })
  try {
    return await Promise.race([isCallerWithinErrorCap(callerKeys), timeout])
  } catch {
    return true
  } finally {
    clearTimeout(timeoutId)
  }
}

// Only a client's request carries an IP; a server-run operation, like a scheduled job or an email render, always counts
const countUnexpectedGraphQLError = async ({userId, ip, operationKind}: RequestLogContext) => {
  const callerKeys = ip ? [`ip:${ip}`, ...(userId ? [`user:${userId}`] : [])] : []
  const isCounted = callerKeys.length === 0 || (await isWithinErrorCapOrUnknown(callerKeys))
  if (isCounted) unexpectedGraphQLErrors.inc({operation_type: operationKind ?? 'unknown'})
}

export default countUnexpectedGraphQLError
