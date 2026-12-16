import {SubscriptionChannel, Threshold} from 'parabol-client/types/constEnums'
import getKysely from '../postgres/getKysely'
import {toEpochSeconds} from './epochTime'
import {
  getBlacklistJWTKey,
  getBlacklistJWTSessionKey,
  getLinkedJWTSessionsKey
} from './getBlacklistJWTKey'
import getRedis from './getRedis'
import publish from './publish'
import {revalidateYjsConnections} from './tiptap/revalidateYjsConnections'

// getVerifiedAuthToken still accepts a token for a few seconds after it expires, so a record lasts a minute longer than the tokens it blocks
const RECORD_LIFESPAN_SECONDS = Math.floor(Threshold.JWT_LIFESPAN / 1000) + 60

// the cutoff only moves forward
const RAISE_CUTOFF_SCRIPT = `
local cutoff, now, lifespan, minStepPastStored = tonumber(ARGV[1]), tonumber(ARGV[2]), tonumber(ARGV[3]), tonumber(ARGV[4])
local storedCutoff = tonumber(redis.call('GET', KEYS[1])) or 0
cutoff = math.max(cutoff, storedCutoff + minStepPastStored)
if cutoff <= storedCutoff then return storedCutoff end
redis.call('SET', KEYS[1], cutoff, 'EX', cutoff - now + lifespan)
return cutoff`

const endSessions = async (
  userId: string,
  cutoff: number,
  {mutatorId, minStepPastStored}: {mutatorId?: string; minStepPastStored: number}
) => {
  await Promise.all([
    getRedis().eval(
      RAISE_CUTOFF_SCRIPT,
      1,
      getBlacklistJWTKey(userId),
      cutoff,
      toEpochSeconds(new Date()),
      RECORD_LIFESPAN_SECONDS,
      minStepPastStored
    ),
    getKysely().deleteFrom('OAuthAPIGrant').where('userId', '=', userId).execute()
  ])
  publish(
    SubscriptionChannel.NOTIFICATION,
    userId,
    'InvalidateSessionsPayload',
    {userId},
    {mutatorId}
  )
  // every socket holding a token from before the cutoff is closed by its token, and the rest hear InvalidateSessionsPayload
  await revalidateYjsConnections({userIds: [userId]})
}

// blacklist all tokens issued before iat, and disconnect every OAuth app so it can't refresh past it
export const blacklistJWT = (userId: string, iat: number, mutatorId?: string) =>
  endSessions(userId, iat, {mutatorId, minStepPastStored: 0})

export const blacklistEveryJWT = (userId: string) =>
  endSessions(userId, toEpochSeconds(new Date()) + 1, {minStepPastStored: 1})

const parseRefreshedJti = (sessionRecord: string | null) => {
  const [recordKind, ...recordFields] = sessionRecord?.split(':') ?? []
  if (recordKind === 'refreshed') return recordFields[1]
  if (recordKind === 'replaced') return recordFields[0]
  return undefined
}

const END_SESSION_SCRIPT = `
local record = redis.call('GET', KEYS[1])
redis.call('SET', KEYS[1], 1, 'EX', ARGV[1])
return record`

// blacklist a session by jti, along with every session refreshed from it or linked to it
// getFreshTokenIfNeeded renews a token under the same jti, so a copy of it can expire up to a full lifespan from now
export const blacklistJWTSession = async (jti: string) => {
  const redis = getRedis()
  const endedJtis = new Set<string>()
  const pendingJtis = [jti]
  while (pendingJtis.length > 0) {
    const endingJti = pendingJtis.pop()
    if (!endingJti || endedJtis.has(endingJti)) continue
    endedJtis.add(endingJti)
    const sessionRecord = (await redis.eval(
      END_SESSION_SCRIPT,
      1,
      getBlacklistJWTSessionKey(endingJti),
      RECORD_LIFESPAN_SECONDS
    )) as string | null
    const linkedJtis = await redis.smembers(getLinkedJWTSessionsKey(endingJti))
    const refreshedJti = parseRefreshedJti(sessionRecord)
    pendingJtis.push(...linkedJtis, ...(refreshedJti ? [refreshedJti] : []))
  }
}

const addLinkedJWTSession = (jti: string, linkedJti: string) => {
  const key = getLinkedJWTSessionsKey(jti)
  return getRedis().multi().sadd(key, linkedJti).expire(key, RECORD_LIFESPAN_SECONDS).exec()
}

// signing out of either session also ends the other. Returns false once the first one has signed out
export const linkJWTSessions = async (jti: string, nextJti: string) => {
  await Promise.all([addLinkedJWTSession(jti, nextJti), addLinkedJWTSession(nextJti, jti)])
  const sessionRecord = await getRedis().get(getBlacklistJWTSessionKey(jti))
  return sessionRecord !== '1'
}

export const getRefreshedJWTSession = async (jti: string) =>
  parseRefreshedJti(await getRedis().get(getBlacklistJWTSessionKey(jti)))

// a session is refreshed once: every refresh of it gets the jti the first one chose, or none once it has been signed out.
// a refresh that took nothing away records when it happened, so sockets opened before it keep working
export const refreshJWTSession = async (
  jti: string,
  nextJti: string,
  {refreshedAt}: {refreshedAt?: number}
) => {
  const key = getBlacklistJWTSessionKey(jti)
  const redis = getRedis()
  const sessionRecord = refreshedAt ? `refreshed:${refreshedAt}:${nextJti}` : `replaced:${nextJti}`
  const isFirstRefresh = await redis.set(key, sessionRecord, 'EX', RECORD_LIFESPAN_SECONDS, 'NX')
  if (!isFirstRefresh) return parseRefreshedJti(await redis.get(key))
  await addLinkedJWTSession(nextJti, jti)
  return nextJti
}
