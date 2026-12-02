import {SubscriptionChannel, Threshold} from 'parabol-client/types/constEnums'
import getKysely from '../postgres/getKysely'
import type {Team} from '../postgres/types'
import {toEpochSeconds} from './epochTime'
import {getBlacklistJWTKey, getBlacklistJWTSessionKey, getLostTeamKey} from './getBlacklistJWTKey'
import getRedis from './getRedis'
import {CLOCK_TOLERANCE_SECONDS} from './getVerifiedAuthToken'
import publish from './publish'
import {revalidateYjsConnections} from './tiptap/revalidateYjsConnections'

// getVerifiedAuthToken still accepts a token for a few seconds after it expires, so a record lasts a minute longer than the tokens it blocks
const RECORD_LIFESPAN_SECONDS = Math.floor(Threshold.JWT_LIFESPAN / 1000) + 60

// blacklist all tokens issued before iat, and disconnect every OAuth app so it can't refresh past it
export const blacklistJWT = async (userId: string, iat: number, mutatorId?: string) => {
  const key = getBlacklistJWTKey(userId)
  const redis = getRedis()
  const expiresIn = iat - toEpochSeconds(new Date()) + RECORD_LIFESPAN_SECONDS
  await Promise.all([
    redis.set(key, iat, 'EX', expiresIn),
    getKysely().deleteFrom('OAuthAPIGrant').where('userId', '=', userId).execute()
  ])
  publish(
    SubscriptionChannel.NOTIFICATION,
    userId,
    'InvalidateSessionsPayload',
    {userId},
    {mutatorId}
  )
  await revalidateYjsConnections({userIds: [userId], hasEndedSession: true})
}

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

// Tokens issued before now can't use the team. The margin also covers a token issued in the same second, by a server
// whose clock runs ahead, or from a team list read just before the change.
// The records go in one MULTI, so a connection lost on the way writes none of them, and a command that fails inside it
// still fails the change
export const revokeTeamAccess = async (teamId: string, userIds: string[]) => {
  if (userIds.length === 0) return
  const lostAt = toEpochSeconds(new Date()) + CLOCK_TOLERANCE_SECONDS
  const transaction = getRedis().multi()
  userIds.forEach((userId) => {
    transaction.set(getLostTeamKey(userId, teamId), lostAt, 'EX', RECORD_LIFESPAN_SECONDS)
  })
  const results = await transaction.exec()
  // exec() reports a failed command in its results instead of rejecting
  const commandError = results?.find(([error]) => error)?.[0]
  if (commandError) throw commandError
}

// an archived team stays out of every token issued before it was archived, even for someone who joins it
export const restoreTeamAccess = async (team: Pick<Team, 'id' | 'isArchived'>, userId: string) => {
  if (team.isArchived) return
  await getRedis().del(getLostTeamKey(userId, team.id))
}
