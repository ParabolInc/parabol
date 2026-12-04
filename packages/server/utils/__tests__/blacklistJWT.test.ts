import {Threshold} from 'parabol-client/types/constEnums'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import {blacklistEveryJWT, blacklistJWT, blacklistJWTSession} from '../blacklistJWT'
import checkBlacklistJWT from '../checkBlacklistJWT'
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

test('a cutoff that lands after a later one leaves the later one in force', async () => {
  const userId = generateUID()
  const now = toEpochSeconds(new Date())
  const passwordResetCutoff = now + 2
  await blacklistJWT(userId, passwordResetCutoff)
  await blacklistJWT(userId, now - 60)
  expect(await getRedis().get(getBlacklistJWTKey(userId))).toBe(String(passwordResetCutoff))
  expect(await checkBlacklistJWT({sub: userId, iat: passwordResetCutoff - 1})).toBe(true)
  expect(await getRedis().ttl(getBlacklistJWTKey(userId))).toBeGreaterThan(
    TOKEN_LIFESPAN + SECONDS_ACCEPTED_AFTER_EXPIRY
  )
})

test('a later cutoff replaces an earlier one', async () => {
  const userId = generateUID()
  const now = toEpochSeconds(new Date())
  await blacklistJWT(userId, now - 60)
  await blacklistJWT(userId, now + 2)
  expect(await getRedis().get(getBlacklistJWTKey(userId))).toBe(String(now + 2))
  expect(await checkBlacklistJWT({sub: userId, iat: now + 1})).toBe(true)
  expect(await getRedis().ttl(getBlacklistJWTKey(userId))).toBeGreaterThan(
    TOKEN_LIFESPAN + SECONDS_ACCEPTED_AFTER_EXPIRY
  )
})

test('the same cutoff written again leaves the record as it was', async () => {
  const userId = generateUID()
  const cutoff = toEpochSeconds(new Date())
  const markedExpirySeconds = 1000
  await blacklistJWT(userId, cutoff)
  await getRedis().expire(getBlacklistJWTKey(userId), markedExpirySeconds)
  await blacklistJWT(userId, cutoff)
  expect(await getRedis().get(getBlacklistJWTKey(userId))).toBe(String(cutoff))
  expect(await getRedis().ttl(getBlacklistJWTKey(userId))).toBeLessThanOrEqual(markedExpirySeconds)
})

test('a cutoff replaces a stored value that is not a number', async () => {
  const userId = generateUID()
  const cutoff = toEpochSeconds(new Date())
  await getRedis().set(getBlacklistJWTKey(userId), 'not a cutoff')
  await blacklistJWT(userId, cutoff)
  expect(await getRedis().get(getBlacklistJWTKey(userId))).toBe(String(cutoff))
  expect(await checkBlacklistJWT({sub: userId, iat: cutoff - 1})).toBe(true)
  expect(await getRedis().ttl(getBlacklistJWTKey(userId))).toBeGreaterThan(
    TOKEN_LIFESPAN + SECONDS_ACCEPTED_AFTER_EXPIRY
  )
})

test('ending an account also blocks a token dated ahead of now, like the one a password reset issues', async () => {
  const userId = generateUID()
  const passwordResetCutoff = toEpochSeconds(new Date()) + 2
  await blacklistJWT(userId, passwordResetCutoff)
  await blacklistEveryJWT(userId)
  expect(await checkBlacklistJWT({sub: userId, iat: passwordResetCutoff})).toBe(true)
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

test('a cutoff to the millisecond is kept exactly and outlasts every token it ends', async () => {
  const userId = generateUID()
  const cutoff = Date.now() / 1000
  await blacklistJWT(userId, cutoff)
  expect(Number(await getRedis().get(getBlacklistJWTKey(userId)))).toBe(cutoff)
  expect(await getRedis().ttl(getBlacklistJWTKey(userId))).toBeGreaterThan(
    TOKEN_LIFESPAN + SECONDS_ACCEPTED_AFTER_EXPIRY
  )
})

test('a session ends by when it started, so a renewed token of an earlier session ends and a session that starts a moment after the cutoff does not', async () => {
  const userId = generateUID()
  const cutoff = toEpochSeconds(new Date()) + 0.5
  await blacklistJWT(userId, cutoff)
  expect(
    await checkBlacklistJWT({sub: userId, iat: Math.ceil(cutoff), auth_time: cutoff - 60})
  ).toBe(true)
  expect(
    await checkBlacklistJWT({sub: userId, iat: Math.floor(cutoff), auth_time: cutoff + 0.001})
  ).toBe(false)
})

test('a token from before sessions had a start is judged by when it was issued', async () => {
  const userId = generateUID()
  const cutoff = toEpochSeconds(new Date()) + 0.5
  await blacklistJWT(userId, cutoff)
  expect(await checkBlacklistJWT({sub: userId, iat: Math.floor(cutoff)})).toBe(true)
  expect(await checkBlacklistJWT({sub: userId, iat: Math.ceil(cutoff)})).toBe(false)
})

test('ending an account after signing out everywhere moves the cutoff a whole second on', async () => {
  const userId = generateUID()
  const cutoff = Date.now() / 1000
  await blacklistJWT(userId, cutoff)
  await blacklistEveryJWT(userId)
  expect(Number(await getRedis().get(getBlacklistJWTKey(userId)))).toBeGreaterThanOrEqual(
    cutoff + 1
  )
  expect(await getRedis().ttl(getBlacklistJWTKey(userId))).toBeGreaterThan(
    TOKEN_LIFESPAN + SECONDS_ACCEPTED_AFTER_EXPIRY
  )
})
