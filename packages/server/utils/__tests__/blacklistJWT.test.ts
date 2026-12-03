import {Threshold} from 'parabol-client/types/constEnums'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import {blacklistJWT, blacklistJWTSession} from '../blacklistJWT'
import {toEpochSeconds} from '../epochTime'
import {getBlacklistJWTKey, getBlacklistJWTSessionKey} from '../getBlacklistJWTKey'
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
