import {SubscriptionChannel, Threshold} from 'parabol-client/types/constEnums'
import getKysely from '../postgres/getKysely'
import {toEpochSeconds} from './epochTime'
import {getBlacklistJWTKey, getBlacklistJWTSessionKey} from './getBlacklistJWTKey'
import getRedis from './getRedis'
import publish from './publish'
import {revalidateYjsConnections} from './tiptap/revalidateYjsConnections'

// getVerifiedAuthToken still accepts a token for a few seconds after it expires, so a record lasts a minute longer than the tokens it blocks
const RECORD_LIFESPAN_SECONDS = Math.floor(Threshold.JWT_LIFESPAN / 1000) + 60

// The cutoff only moves forward, so a write that lands late can't bring back tokens a later one blocked.
// A cutoff that stays keeps its expiry, which is later than the one a lower cutoff would get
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
  await revalidateYjsConnections({userIds: [userId]})
}

// blacklist all tokens issued before iat, and disconnect every OAuth app so it can't refresh past it
export const blacklistJWT = (userId: string, iat: number, mutatorId?: string) =>
  endSessions(userId, iat, {mutatorId, minStepPastStored: 0})

// an ended account blocks every token, even one dated ahead of now, like the token a password reset still running issues
export const blacklistEveryJWT = (userId: string) =>
  endSessions(userId, toEpochSeconds(new Date()) + 1, {minStepPastStored: 1})

// blacklist a single session by jti. A refresh that took nothing away records when it happened, so sockets opened before it keep working
// getFreshTokenIfNeeded renews a token under the same jti, so a copy of it can expire up to a full lifespan from now
export const blacklistJWTSession = async (
  jti: string,
  {refreshedAt}: {refreshedAt?: number} = {}
) => {
  const key = getBlacklistJWTSessionKey(jti)
  const redis = getRedis()
  await redis.set(key, refreshedAt ? `refreshed:${refreshedAt}` : 1, 'EX', RECORD_LIFESPAN_SECONDS)
}
