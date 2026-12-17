import {randomBytes} from 'crypto'
import {GraphQLError} from 'graphql'
import mime from 'mime-types'
import {
  MAX_DIRECT_UPLOAD_SIZE_FREE,
  MAX_DIRECT_UPLOAD_SIZE_PAID
} from '../../../../client/shared/directUploadLimits'
import {
  signUserAssetUploadToken,
  USER_ASSET_UPLOAD_LIFETIME_MS
} from '../../../fileStorage/directUploadToken'
import type {PartialPath} from '../../../fileStorage/FileStoreManager'
import getFileStoreManager from '../../../fileStorage/getFileStoreManager'
import {
  holdUserAssetUpload,
  releaseUserAssetUpload
} from '../../../fileStorage/userAssetUploadHolds'
import {getUserId} from '../../../utils/authorization'
import {CipherId} from '../../../utils/CipherId'
import {Logger} from '../../../utils/Logger'
import type {MutationResolvers} from '../resolverTypes'
import {checkUserBytesAvailable} from './uploadUserAsset'

const MAX_NAME_LENGTH = 255

const createUserAssetUpload: MutationResolvers['createUserAssetUpload'] = async (
  _,
  {pageId, name, contentType: requestedContentType, size},
  {authToken, dataLoader}
) => {
  if (size <= 0) {
    throw new GraphQLError('The file is empty', {extensions: {code: 'BAD_USER_INPUT'}})
  }
  if (name.length > MAX_NAME_LENGTH) {
    throw new GraphQLError(`The file name is over ${MAX_NAME_LENGTH} characters`, {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const contentType = requestedContentType.split(';')[0]!.trim().toLowerCase()
  const extension = mime.extension(contentType)
  if (!extension) {
    throw new GraphQLError(`Unable to determine extension for ${contentType}`, {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const extensionType = mime.lookup(extension) || ''
  if (contentType.startsWith('image/') || extensionType.startsWith('image/')) {
    throw new GraphQLError('Upload images with uploadUserAsset', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const [dbPageId, pageCode, entity] = CipherId.fromClient(pageId)
  if (entity !== 'page') {
    throw new GraphQLError('Invalid page id', {extensions: {code: 'BAD_USER_INPUT'}})
  }
  if (!(await dataLoader.get('pages').load(dbPageId))) {
    throw new GraphQLError('Page not found', {extensions: {code: 'NOT_FOUND'}})
  }
  const viewerId = getUserId(authToken)
  const viewerTier = await dataLoader.get('highestTierForUserId').load(viewerId)
  const maxSize =
    viewerTier === 'starter' ? MAX_DIRECT_UPLOAD_SIZE_FREE : MAX_DIRECT_UPLOAD_SIZE_PAID
  if (size > maxSize) {
    throw new GraphQLError(`Max file size is ${maxSize} bytes`, {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const key: PartialPath = `Page/${pageCode}/assets/${randomBytes(18).toString('base64url')}.${extension}`
  const expiresAt = Date.now() + USER_ASSET_UPLOAD_LIFETIME_MS
  const heldBytes = await holdUserAssetUpload(viewerId, key, size, expiresAt).catch((e) => {
    Logger.warn(e)
    throw new GraphQLError('Could not start the upload', {
      extensions: {code: 'SERVICE_UNAVAILABLE'}
    })
  })
  const token = signUserAssetUploadToken(
    {sub: viewerId, key, size, type: contentType, name},
    USER_ASSET_UPLOAD_LIFETIME_MS / 1000
  )
  const directUpload = await checkUserBytesAvailable(dataLoader, viewerId, viewerTier, heldBytes)
    .then(async () => {
      const manager = await getFileStoreManager()
      return manager.createDirectUpload(key, size, token).catch((e) => {
        Logger.warn(e)
        throw new GraphQLError('Could not start the upload', {
          extensions: {code: 'SERVICE_UNAVAILABLE'}
        })
      })
    })
    .catch(async (e) => {
      await releaseUserAssetUpload(viewerId, key, size)
      throw e
    })
  return {
    url: directUpload.url,
    headers: Object.entries(directUpload.headers).map(([headerName, value]) => ({
      name: headerName,
      value
    })),
    token
  }
}

export default createUserAssetUpload
