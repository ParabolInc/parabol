import makeAppURL from '../../client/utils/makeAppURL'
import appOrigin from '../appOrigin'
import generateUID from '../generateUID'
import type {AssetScopeEnum} from '../graphql/public/resolverTypes'
import isContentHashed from '../utils/isContentHashed'
import getUserFileContentType from './getUserFileContentType'

// /assets serves only the store; a direct upload waits in the upload dir until finishing moves it
export type FileAssetDir = 'store' | 'build' | 'upload'

export type AssetType = 'assets' | 'atlassian' | 'picture' | 'metadata' | 'template'
export type PartialPath =
  | `${AssetScopeEnum}/${string}/${AssetType}/${string}.${string}`
  | `Organization/${string}/idpMetadata/${string}.xml`
  | `__debug__/${string}`
  | `build/${string}`

export type DirectUpload = {
  url: string
  headers: Record<string, string>
}

export type StagedUpload = {
  size: number
  firstBytes: Uint8Array
}

export type PutFileOptions = {
  contentDisposition?: string
  contentType?: string
  cacheControl?: string
}

export default abstract class FileStoreManager {
  abstract baseUrl: string
  // true only when the store confirms the file is there, so a file it can't vouch for gets written again
  abstract checkExists(fileName: string, assetDir?: FileAssetDir): Promise<boolean>
  abstract prependPath(partialPath: string, assetDir?: FileAssetDir): string
  abstract getPublicFileLocation(fullPath: string): string

  protected abstract putFile(
    file: ArrayBufferLike | Buffer<ArrayBufferLike>,
    fullPath: string,
    options?: PutFileOptions
  ): Promise<void>
  protected getBuildFileCacheControl(partialPath: string) {
    return isContentHashed(partialPath) ? 'public, max-age=31536000, immutable' : undefined
  }
  abstract putBuildFile(
    file: ArrayBufferLike | Buffer<ArrayBufferLike>,
    partialPath: string
  ): Promise<string>

  abstract copyFile(oldKey: PartialPath, newKey: PartialPath): Promise<string>
  abstract getFileSize(partialPath: PartialPath): Promise<number>
  abstract moveFile(
    oldKey: PartialPath,
    newKey: PartialPath,
    fromAssetDir?: FileAssetDir
  ): Promise<void>
  abstract presignUrl(partialPath: PartialPath, expiresIn?: number): Promise<string>
  abstract createDirectUpload(
    partialPath: PartialPath,
    size: number,
    uploadToken: string
  ): Promise<DirectUpload>
  abstract readUpload(partialPath: PartialPath, byteCount: number): Promise<StagedUpload | null>
  // leaves the upload key unable to take another upload, so a finished or refused one can't be sent again
  abstract closeUpload(partialPath: PartialPath): Promise<void>
  // true once nothing more can arrive for the upload, so its hold can be dropped
  abstract cancelUpload(partialPath: PartialPath): Promise<boolean>
  // closes an upload that has not arrived, unless it arrives first or is still being sent
  abstract closeMissingUpload(partialPath: PartialPath): Promise<'closed' | 'arrived' | 'sending'>
  // in seconds. S3 refuses to sign for longer than 7 days
  async getPresignedUrlMaxLifetime() {
    return 604800
  }

  private userFileWritesByPath = new Map<PartialPath, Promise<string>>()

  putUserFile(file: ArrayBufferLike | Buffer<ArrayBufferLike>, partialPath: PartialPath) {
    const existingWrite = this.userFileWritesByPath.get(partialPath)
    if (existingWrite) return existingWrite
    const write = this.writeUserFile(file, partialPath)
    this.userFileWritesByPath.set(partialPath, write)
    write.then(
      // GCS allows one write per object per second, so a write right after this one would get a 429
      () => setTimeout(() => this.userFileWritesByPath.delete(partialPath), 1000).unref(),
      () => this.userFileWritesByPath.delete(partialPath)
    )
    return write
  }

  private async writeUserFile(
    file: ArrayBufferLike | Buffer<ArrayBufferLike>,
    partialPath: PartialPath
  ) {
    const fullPath = this.prependPath(partialPath)
    await this.putFile(file, fullPath, {
      contentDisposition: 'attachment',
      contentType: getUserFileContentType(partialPath)
    })
    return this.getUserFileUrl(partialPath)
  }

  getUserFileUrl(partialPath: PartialPath) {
    return makeAppURL(appOrigin, `/assets/${partialPath}`)
  }
  async putUserAvatar(
    file: ArrayBufferLike | Buffer<ArrayBufferLike>,
    userId: string,
    ext: string,
    name?: string
  ) {
    const filename = name ?? generateUID()
    // replace the first dot, if there is one, but not any other dots
    const dotfreeExt = ext.replace(/^\./, '')
    return this.putUserFile(file, `User/${userId}/picture/${filename}.${dotfreeExt}`)
  }

  async putOrgAvatar(file: Buffer<ArrayBufferLike>, orgId: string, ext: string, name?: string) {
    const filename = name ?? generateUID()
    const dotfreeExt = ext.replace(/^\./, '')
    return this.putUserFile(file, `Organization/${orgId}/picture/${filename}.${dotfreeExt}`)
  }

  async putTemplateIllustration(
    file: Buffer<ArrayBufferLike>,
    orgId: string,
    ext: string,
    name?: string
  ) {
    const filename = name ?? generateUID()
    const dotfreeExt = ext.replace(/^\./, '')
    return this.putUserFile(file, `Organization/${orgId}/template/${filename}.${dotfreeExt}`)
  }

  async putDebugFile(file: Buffer<ArrayBufferLike>, nameWithExt: string) {
    return this.putUserFile(file, `__debug__/${nameWithExt}`)
  }
}
