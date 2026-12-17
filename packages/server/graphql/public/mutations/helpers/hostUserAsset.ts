import base64url from 'base64url'
import {createHash} from 'crypto'
import {GraphQLError} from 'graphql'
import mime from 'mime-types'
import {MAX_FILE_SIZE_FREE, MAX_FILE_SIZE_PAID} from '../../../../../client/utils/constants'
import type AuthToken from '../../../../database/types/AuthToken'
import type {PartialPath} from '../../../../fileStorage/FileStoreManager'
import getFileStoreManager from '../../../../fileStorage/getFileStoreManager'
import {isParabolHostedAsset} from '../../../../fileStorage/isParabolHostedAsset'
import {getUserId} from '../../../../utils/authorization'
import {compressImage} from '../../../../utils/compressImage'
import {fetchUntrusted} from '../../../../utils/fetchUntrusted'
import {Logger} from '../../../../utils/Logger'
import type {DataLoaderWorker} from '../../../graphql'
import type {ResourceGrants} from '../../ResourceGrants'
import type {AssetScopeEnum} from '../../resolverTypes'
import {
  checkUserBytesAvailable,
  incrementUserBytesUploaded,
  reserveUserBytes
} from '../uploadUserAsset'
import {checkSourceAssetAccess} from './checkSourceAssetAccess'

// Copies a URL into the file store on the viewer's quota, reading Parabol assets with the viewer's access
export const hostUserAsset = async (
  parsedUrl: URL,
  authToken: AuthToken,
  scope: AssetScopeEnum,
  scopeCode: string,
  dataLoader: DataLoaderWorker,
  resourceGrants: ResourceGrants | null
) => {
  const url = parsedUrl.href
  const viewerId = getUserId(authToken)
  const viewerTier = await dataLoader.get('highestTierForUserId').load(viewerId)
  await checkUserBytesAvailable(dataLoader, viewerId, viewerTier)
  if (isParabolHostedAsset(parsedUrl)) {
    // if we host it, just make a copy of it in the new directory
    const manager = await getFileStoreManager()
    const {sourcePartialPath, assetType, filename} = await checkSourceAssetAccess(
      parsedUrl,
      authToken,
      resourceGrants
    )
    const targetPartialPath = `${scope}/${scopeCode}/${assetType}/${filename}` as PartialPath
    const couldNotCopy = (e: unknown) => {
      Logger.warn(e)
      return new GraphQLError('Could not copy parabol asset', {
        extensions: {code: 'SERVICE_UNAVAILABLE'}
      })
    }
    const sizeInBytes = await manager.getFileSize(sourcePartialPath).catch((e) => {
      throw couldNotCopy(e)
    })
    await reserveUserBytes(dataLoader, viewerId, viewerTier, sizeInBytes)
    const newUrl = await manager.copyFile(sourcePartialPath, targetPartialPath).catch(async (e) => {
      await incrementUserBytesUploaded(viewerId, -sizeInBytes)
      throw couldNotCopy(e)
    })
    return {
      url: newUrl,
      name: filename,
      type: mime.lookup(filename) || 'application/octet-stream',
      size: sizeInBytes
    }
  }
  const maxFileSize = viewerTier === 'starter' ? MAX_FILE_SIZE_FREE : MAX_FILE_SIZE_PAID
  const asset = await fetchUntrusted(url, maxFileSize)
  if (!asset) {
    throw new GraphQLError('Unable to fetch asset', {extensions: {code: 'BAD_USER_INPUT'}})
  }
  const {contentType, buffer} = asset
  const ext = mime.extension(contentType)
  if (!ext) {
    throw new GraphQLError(`Unable to determine extension for ${contentType}`, {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  let fileBuffer = buffer
  let fileExtension = ext
  if (contentType.includes('image')) {
    const compressionRes = await compressImage(buffer, ext)
    fileBuffer = compressionRes.buffer
    fileExtension = compressionRes.extension
    if (fileBuffer.byteLength > 2 ** 23) {
      throw new GraphQLError(`Max asset size is ${2 ** 23} bytes`, {
        extensions: {code: 'BAD_USER_INPUT'}
      })
    }
  }
  const hashName = base64url.fromBase64(createHash('sha256').update(fileBuffer).digest('base64'))
  await reserveUserBytes(dataLoader, viewerId, viewerTier, fileBuffer.byteLength)
  const manager = await getFileStoreManager()
  const hostedUrl = await manager
    .putUserFile(fileBuffer, `${scope}/${scopeCode}/assets/${hashName}.${fileExtension}`)
    .catch(async (e) => {
      await incrementUserBytesUploaded(viewerId, -fileBuffer.byteLength)
      throw e
    })

  return {
    url: hostedUrl,
    name: `${hashName}.${fileExtension}`,
    type: contentType,
    size: fileBuffer.byteLength
  }
}
