import {SubscriptionChannel, Threshold} from 'parabol-client/types/constEnums'
import getKysely from '../postgres/getKysely'
import {toEpochSeconds} from './epochTime'
import {getBlacklistJWTKey, getBlacklistJWTSessionKey} from './getBlacklistJWTKey'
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
redis.call('SET', KEYS[1], cutoff, 'EX', math.ceil(cutoff - now + lifespan))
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
    getKysely().deleteFrom('OAuthAPIGrant').where('userId', '=', userId).execute(),
    getKysely().deleteFrom('OAuthAPICode').where('userId', '=', userId).execute()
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

// end every session that started before cutoff, and disconnect every OAuth app, approvals not yet exchanged included, so none can refresh past it
export const blacklistJWT = (userId: string, cutoff: number, mutatorId?: string) =>
  endSessions(userId, cutoff, {mutatorId, minStepPastStored: 0})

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
