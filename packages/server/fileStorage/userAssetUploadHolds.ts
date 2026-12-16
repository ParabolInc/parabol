import ms from 'ms'
import getRedis from '../utils/getRedis'
import {Logger} from '../utils/Logger'
import RedisLockQueue from '../utils/RedisLockQueue'
import {DIRECT_UPLOAD_SESSION_LIFETIME_MS} from './directUploadToken'
import type {PartialPath} from './FileStoreManager'
import getFileStoreManager from './getFileStoreManager'

const getHoldsKey = (userId: string) => `userAssetUploadHolds:${userId}`
const getHold = (key: PartialPath, size: number) => `${size}:${key}`
const getHoldKey = (hold: string) => hold.slice(hold.indexOf(':') + 1) as PartialPath

export const getUserAssetUploadLock = (key: PartialPath) =>
  new RedisLockQueue(`finishUserAssetUpload:${key}`, ms('5m'))

const closeExpiredUpload = async (key: PartialPath) => {
  const manager = await getFileStoreManager()
  const lock = getUserAssetUploadLock(key)
  try {
    await lock.lock(ms('10s'))
    if (!(await manager.cancelUpload(key))) return false
    await manager.closeUpload(key)
    return true
  } catch (e) {
    Logger.warn(e)
    return false
  } finally {
    await lock.unlock().catch(Logger.warn)
  }
}

const dropExpiredHolds = async (holdsKey: string) => {
  const expiredHolds = await getRedis().zrangebyscore(holdsKey, '-inf', Date.now())
  if (expiredHolds.length === 0) return
  const cancelledHolds = await Promise.all(
    expiredHolds.map(async (hold) => ((await closeExpiredUpload(getHoldKey(hold))) ? hold : null))
  )
  const droppableHolds = cancelledHolds.filter((hold): hold is string => hold !== null)
  if (droppableHolds.length > 0) await getRedis().zrem(holdsKey, ...droppableHolds)
}

export const holdUserAssetUpload = async (
  userId: string,
  key: PartialPath,
  size: number,
  expiresAt: number
) => {
  const holdsKey = getHoldsKey(userId)
  await dropExpiredHolds(holdsKey)
  const results = await getRedis()
    .multi()
    .zadd(holdsKey, expiresAt, getHold(key, size))
    .pexpireat(holdsKey, expiresAt + DIRECT_UPLOAD_SESSION_LIFETIME_MS)
    .zrange(holdsKey, 0, -1)
    .exec()
  const holds = results?.[2]?.[1]
  if (!Array.isArray(holds)) throw new Error('Could not read the upload holds')
  return holds.reduce<number>((heldBytes, hold) => heldBytes + Number.parseInt(String(hold)), 0)
}

export const releaseUserAssetUpload = async (userId: string, key: PartialPath, size: number) => {
  await getRedis().zrem(getHoldsKey(userId), getHold(key, size))
}
