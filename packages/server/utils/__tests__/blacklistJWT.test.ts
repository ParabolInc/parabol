import type {ChainableCommander} from 'ioredis'
import {Threshold} from 'parabol-client/types/constEnums'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import {
  blacklistJWT,
  blacklistJWTSession,
  restoreTeamAccess,
  revokeTeamAccess
} from '../blacklistJWT'
import {toEpochSeconds} from '../epochTime'
import {getBlacklistJWTKey, getBlacklistJWTSessionKey, getLostTeamKey} from '../getBlacklistJWTKey'
import getPubSub from '../getPubSub'
import getRedis from '../getRedis'

const TOKEN_LIFESPAN = Threshold.JWT_LIFESPAN / 1000
// getVerifiedAuthToken's clockTolerance
const SECONDS_ACCEPTED_AFTER_EXPIRY = 10

afterAll(async () => {
  const pubSub = getPubSub()
  pubSub.destroy()
  await Promise.all([pubSub.publisher.quit(), pubSub.subscriber.quit(), getRedis().quit()])
  await getKysely().destroy()
})

test('a signed-out session stays blocked for longer than a copy of its token renewed now is accepted', async () => {
  const jti = generateUID()
  await blacklistJWTSession(jti)
  expect(await getRedis().ttl(getBlacklistJWTSessionKey(jti))).toBeGreaterThan(
    TOKEN_LIFESPAN + SECONDS_ACCEPTED_AFTER_EXPIRY
  )
})

test('ending every session of a user stays in force for longer than any token it blocks is accepted', async () => {
  const userId = generateUID()
  await blacklistJWT(userId, toEpochSeconds(new Date()) + 1)
  expect(await getRedis().ttl(getBlacklistJWTKey(userId))).toBeGreaterThan(
    TOKEN_LIFESPAN + SECONDS_ACCEPTED_AFTER_EXPIRY
  )
})

test('every session can be ended with a token in the seconds after it expires', async () => {
  const userId = generateUID()
  const iat = toEpochSeconds(new Date()) - TOKEN_LIFESPAN
  await blacklistJWT(userId, iat)
  expect(await getRedis().get(getBlacklistJWTKey(userId))).toBe(String(iat))
})

test('losing a team blocks it for each person in every token issued up to then, even by a server whose clock runs ahead', async () => {
  const teamId = generateUID()
  const userIds = [generateUID(), generateUID()]
  const now = toEpochSeconds(new Date())
  await revokeTeamAccess(teamId, userIds)
  for (const userId of userIds) {
    const lostAt = Number(await getRedis().get(getLostTeamKey(userId, teamId)))
    expect(lostAt).toBeGreaterThanOrEqual(now + SECONDS_ACCEPTED_AFTER_EXPIRY)
  }
})

test('losing a team stays in force for longer than any token it blocks is accepted', async () => {
  const teamId = generateUID()
  const userId = generateUID()
  await revokeTeamAccess(teamId, [userId])
  const key = getLostTeamKey(userId, teamId)
  const [lostAt, secondsLeft] = await Promise.all([getRedis().get(key), getRedis().ttl(key)])
  const lastTokenAcceptedAt = Number(lostAt) + TOKEN_LIFESPAN + SECONDS_ACCEPTED_AFTER_EXPIRY
  expect(toEpochSeconds(new Date()) + secondsLeft).toBeGreaterThan(lastTokenAcceptedAt)
})

test('rejoining a team lets the sessions from before the loss use it again', async () => {
  const teamId = generateUID()
  const [rejoinedUserId, removedUserId] = [generateUID(), generateUID()]
  await revokeTeamAccess(teamId, [rejoinedUserId, removedUserId])
  await restoreTeamAccess({id: teamId, isArchived: false}, rejoinedUserId)
  expect(await getRedis().get(getLostTeamKey(rejoinedUserId, teamId))).toBeNull()
  expect(await getRedis().get(getLostTeamKey(removedUserId, teamId))).not.toBeNull()
})

test('joining an archived team keeps it out of the sessions from before it was archived', async () => {
  const teamId = generateUID()
  const userId = generateUID()
  await revokeTeamAccess(teamId, [userId])
  await restoreTeamAccess({id: teamId, isArchived: true}, userId)
  expect(await getRedis().get(getLostTeamKey(userId, teamId))).not.toBeNull()
})

test('losing a team fails when one of its records could not be written', async () => {
  const writeError = new Error('write failed')
  const transaction: {set: () => unknown; exec: () => Promise<[Error | null, unknown][]>} = {
    set: () => transaction,
    exec: async () => [
      [null, 'OK'],
      [writeError, null]
    ]
  }
  jest.spyOn(getRedis(), 'multi').mockReturnValueOnce(transaction as unknown as ChainableCommander)
  await expect(revokeTeamAccess(generateUID(), [generateUID(), generateUID()])).rejects.toBe(
    writeError
  )
})
