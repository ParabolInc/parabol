import {GraphQLError} from 'graphql'
import ms from 'ms'
import {
  checkFileMimeType,
  SNIFFED_BYTE_COUNT
} from '../../../../client/shared/utils/checkFileMimeType'
import {verifyUserAssetUploadToken} from '../../../fileStorage/directUploadToken'
import getFileStoreManager from '../../../fileStorage/getFileStoreManager'
import {
  getUserAssetUploadLock,
  releaseUserAssetUpload
} from '../../../fileStorage/userAssetUploadHolds'
import {getUserId} from '../../../utils/authorization'
import {Logger} from '../../../utils/Logger'
import type {MutationResolvers} from '../resolverTypes'
import {incrementUserBytesUploaded, reserveUserBytes} from './uploadUserAsset'

const FINISH_WAIT_MS = ms('1m')

const finishUserAssetUpload: MutationResolvers['finishUserAssetUpload'] = async (
  _,
  {token},
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)
  const claims = verifyUserAssetUploadToken(token)
  if (!claims) {
    throw new GraphQLError('The upload is invalid or expired. Please try again', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const {key, size, type, name} = claims
  const manager = await getFileStoreManager()
  const finishedUpload = {url: manager.getUserFileUrl(key), name, type, size}
  const closeUpload = async () => {
    await manager.closeUpload(key)
    await releaseUserAssetUpload(viewerId, key, size)
  }
  const finish = async () => {
    if (await manager.checkExists(key)) {
      await closeUpload().catch(Logger.warn)
      return finishedUpload
    }
    let upload = await manager.readUpload(key, SNIFFED_BYTE_COUNT)
    if (!upload) {
      const missingUpload = await manager.closeMissingUpload(key)
      if (missingUpload === 'sending') {
        throw new GraphQLError('The file is still uploading. Please try again', {
          extensions: {code: 'CONFLICT'}
        })
      }
      if (missingUpload === 'closed') {
        await releaseUserAssetUpload(viewerId, key, size)
        throw new GraphQLError('The file has not arrived', {extensions: {code: 'NOT_FOUND'}})
      }
      upload = await manager.readUpload(key, SNIFFED_BYTE_COUNT)
    }
    if (!upload || upload.size === 0) {
      await releaseUserAssetUpload(viewerId, key, size)
      throw new GraphQLError('The upload is no longer open. Please try again', {
        extensions: {code: 'CONFLICT'}
      })
    }
    const uploadError =
      upload.size === size
        ? checkFileMimeType(upload.firstBytes, type)
        : `Expected ${size} bytes but received ${upload.size}`
    if (uploadError) {
      await closeUpload()
      throw new GraphQLError(uploadError, {extensions: {code: 'BAD_USER_INPUT'}})
    }
    const viewerTier = await dataLoader.get('highestTierForUserId').load(viewerId)
    await reserveUserBytes(dataLoader, viewerId, viewerTier, size).catch(async (e) => {
      await closeUpload()
      throw e
    })
    await manager.moveFile(key, key, 'upload').catch(async (e) => {
      if (await manager.checkExists(key)) return
      await incrementUserBytesUploaded(viewerId, -size)
      throw e
    })
    await closeUpload().catch(Logger.warn)
    return finishedUpload
  }
  const lock = getUserAssetUploadLock(key)
  try {
    await lock.lock(FINISH_WAIT_MS)
    return await finish()
  } catch (e) {
    if (e instanceof GraphQLError) throw e
    Logger.warn(e)
    throw new GraphQLError('Could not finish the upload. Please try again', {
      extensions: {code: 'SERVICE_UNAVAILABLE'}
    })
  } finally {
    await lock.unlock()
  }
}

export default finishUserAssetUpload
