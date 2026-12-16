import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client
} from '@aws-sdk/client-s3'
import {getSignedUrl} from '@aws-sdk/s3-request-presigner'
import type {RetryErrorInfo, StandardRetryToken} from '@smithy/types'
import {StandardRetryStrategy} from '@smithy/util-retry'
import mime from 'mime-types'
import makeAppURL from 'parabol-client/utils/makeAppURL'
import path from 'path'
import appOrigin from '../appOrigin'
import {Logger} from '../utils/Logger'
import FileStoreManager, {
  type FileAssetDir,
  type PartialPath,
  type PutFileOptions
} from './FileStoreManager'
import getUserFileContentType from './getUserFileContentType'

class CloudflareRetry extends StandardRetryStrategy {
  public async refreshRetryTokenForRetry(
    tokenToRenew: StandardRetryToken,
    errorInfo: RetryErrorInfo
  ): Promise<StandardRetryToken> {
    const status = errorInfo.error?.$response?.statusCode
    if (status && status >= 520 && status < 530) {
      const date = errorInfo.error?.$response?.headers?.date
      Logger.log('Retrying after Cloudflare error', {
        status,
        date: date && new Date(date).toISOString(),
        path: errorInfo.error?.$response?.body?.req?.path
      })
      // Cloudflare swallows the error, so let's treat it as a transient and retry
      errorInfo.errorType = 'TRANSIENT'
    }
    const token = await super.refreshRetryTokenForRetry(tokenToRenew, errorInfo)
    return token
  }
}

// the deploy chart substitutes real values for `key_*` placeholders, so an unsubstituted placeholder means unset
const getEnv = (name: string) => {
  const value = process.env[name]
  return !value || value === `key_${name}` ? undefined : value
}

const DIRECT_UPLOAD_URL_LIFETIME = 900

export default class S3Manager extends FileStoreManager {
  // e.g. development, production
  private envSubDir: string

  // e.g. action-files.parabol.co
  private bucket: string

  // e.g. https://action-files.parabol.co
  baseUrl: string
  private s3: S3Client
  constructor() {
    super()
    const CDN_BASE_URL = getEnv('CDN_BASE_URL')
    const AWS_REGION = getEnv('AWS_REGION')
    const AWS_SECRET_ACCESS_KEY = getEnv('AWS_SECRET_ACCESS_KEY')
    const AWS_ACCESS_KEY_ID = getEnv('AWS_ACCESS_KEY_ID')
    const AWS_S3_BUCKET = getEnv('AWS_S3_BUCKET')
    if (!CDN_BASE_URL) {
      throw new Error('CDN_BASE_URL ENV VAR NOT SET')
    }

    const baseUrl = new URL(CDN_BASE_URL.replace(/^\/+/, 'https://'))
    const {hostname, pathname} = baseUrl
    if (!hostname || !pathname) {
      throw new Error('CDN_BASE_URL ENV VAR IS INVALID')
    }
    if (pathname.endsWith('/'))
      throw new Error('CDN_BASE_URL must end with the env, no trailing slash, e.g. /production')

    if (!AWS_S3_BUCKET) {
      throw new Error('AWS_S3_BUCKET required when using AWS S3 as filestore provider')
    }

    this.envSubDir = pathname.split('/').at(-1) as string

    this.baseUrl = baseUrl.href.slice(0, baseUrl.href.lastIndexOf(this.envSubDir))
    this.bucket = AWS_S3_BUCKET

    // the default chain reads these from the environment itself, so a placeholder left in the pod spec
    // would beat the IRSA web identity token
    if (!AWS_ACCESS_KEY_ID) delete process.env.AWS_ACCESS_KEY_ID
    if (!AWS_SECRET_ACCESS_KEY) delete process.env.AWS_SECRET_ACCESS_KEY

    // when unset, the SDK's default chain resolves credentials from IRSA, an instance profile, or shared config
    const credentials =
      AWS_ACCESS_KEY_ID && AWS_SECRET_ACCESS_KEY
        ? {
            accessKeyId: AWS_ACCESS_KEY_ID,
            secretAccessKey: AWS_SECRET_ACCESS_KEY
          }
        : undefined
    this.s3 = new S3Client({
      credentials,
      // Using true fails to work on the checkExist method, it returns a 403
      bucketEndpoint: false,
      region: AWS_REGION,
      followRegionRedirects: true,
      retryStrategy: new CloudflareRetry(3)
    })
  }

  protected async putFile(file: ArrayBufferLike, fullPath: string, options?: PutFileOptions) {
    const s3Params = {
      Body: Buffer.from(file),
      Bucket: this.bucket,
      Key: fullPath,
      ContentType: options?.contentType || mime.lookup(fullPath) || 'application/octet-stream',
      ...(options?.contentDisposition && {ContentDisposition: options.contentDisposition}),
      ...(options?.cacheControl && {CacheControl: options.cacheControl})
    }
    await this.s3.send(new PutObjectCommand(s3Params))
  }

  prependPath(partialPath: string, assetDir: FileAssetDir = 'store') {
    return path.join(this.envSubDir, assetDir, partialPath)
  }

  getPublicFileLocation(fullPath: string) {
    return `${this.baseUrl}${fullPath}`
  }

  async putBuildFile(file: ArrayBufferLike, partialPath: string): Promise<string> {
    const fullPath = this.prependPath(partialPath, 'build')
    await this.putFile(file, fullPath, {cacheControl: this.getBuildFileCacheControl(partialPath)})
    return this.getPublicFileLocation(fullPath)
  }
  async checkExists(key: string, assetDir?: FileAssetDir) {
    const Key = this.prependPath(key, assetDir)
    try {
      await this.s3.send(new HeadObjectCommand({Bucket: this.bucket, Key}))
      return true
    } catch (e) {
      if (!(e instanceof Error && e.name === 'NotFound')) {
        Logger.log(`Invalid error ${(e as Error).name}`)
      }
      return false
    }
  }

  private async copyObject(
    oldPartialPath: PartialPath,
    newPartialPath: PartialPath,
    fromAssetDir: FileAssetDir
  ) {
    const oldFullPath = decodeURI(this.prependPath(oldPartialPath, fromAssetDir))
    await this.s3.send(
      new CopyObjectCommand({
        Bucket: this.bucket,
        CopySource: encodeURI(`${this.bucket}/${oldFullPath}`),
        Key: decodeURI(this.prependPath(newPartialPath))
      })
    )
    return oldFullPath
  }

  async copyFile(oldPartialPath: PartialPath, newPartialPath: PartialPath) {
    await this.copyObject(oldPartialPath, newPartialPath, 'store')
    return makeAppURL(appOrigin, `/assets/${newPartialPath}`)
  }

  async getFileSize(partialPath: PartialPath) {
    const {ContentLength} = await this.s3.send(
      new HeadObjectCommand({Bucket: this.bucket, Key: decodeURI(this.prependPath(partialPath))})
    )
    if (ContentLength === undefined) {
      throw new Error(`S3 Size Error: no ContentLength. ${partialPath}`)
    }
    return ContentLength
  }

  async moveFile(
    oldPartialPath: PartialPath,
    newPartialPath: PartialPath,
    fromAssetDir: FileAssetDir = 'store'
  ) {
    const oldFullPath = await this.copyObject(oldPartialPath, newPartialPath, fromAssetDir)
    await this.s3.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: oldFullPath
      })
    )
  }

  // A URL signed with temporary credentials, like those of an IRSA role, stops working when they expire
  async getPresignedUrlMaxLifetime() {
    const maxLifetime = await super.getPresignedUrlMaxLifetime()
    const {expiration} = await this.s3.config.credentials()
    if (!expiration) return maxLifetime
    return Math.min(maxLifetime, Math.floor((expiration.getTime() - Date.now()) / 1000))
  }

  async createDirectUpload(partialPath: PartialPath, size: number) {
    const contentType = getUserFileContentType(partialPath)
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: decodeURI(this.prependPath(partialPath, 'upload')),
      ContentType: contentType,
      ContentLength: size,
      ContentDisposition: 'attachment',
      IfNoneMatch: '*'
    })
    const maxLifetime = await this.getPresignedUrlMaxLifetime()
    const url = await getSignedUrl(this.s3, command, {
      expiresIn: Math.min(DIRECT_UPLOAD_URL_LIFETIME, maxLifetime),
      signableHeaders: new Set([
        'content-type',
        'content-length',
        'content-disposition',
        'if-none-match'
      ])
    })
    return {
      url,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': 'attachment',
        'If-None-Match': '*'
      }
    }
  }

  async readUpload(partialPath: PartialPath, byteCount: number) {
    try {
      const {Body, ContentRange} = await this.s3.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: decodeURI(this.prependPath(partialPath, 'upload')),
          Range: `bytes=0-${byteCount - 1}`
        })
      )
      if (!Body || !ContentRange) throw new Error(`S3 Read Error: no Body. ${partialPath}`)
      const bytes = await Body.transformToByteArray()
      return {size: Number(ContentRange.split('/')[1]), firstBytes: bytes.subarray(0, byteCount)}
    } catch (e) {
      if (e instanceof Error && e.name === 'NoSuchKey') return null
      if (e instanceof Error && e.name === 'InvalidRange')
        return {size: 0, firstBytes: new Uint8Array()}
      throw e
    }
  }

  async cancelUpload() {
    return true
  }

  async closeMissingUpload(partialPath: PartialPath) {
    try {
      await this.s3.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: decodeURI(this.prependPath(partialPath, 'upload')),
          Body: '',
          IfNoneMatch: '*'
        })
      )
      return 'closed' as const
    } catch (e) {
      if (e instanceof Error && e.name === 'PreconditionFailed') return 'arrived' as const
      if (e instanceof Error && e.name === 'ConditionalRequestConflict') return 'sending' as const
      throw e
    }
  }

  async closeUpload(partialPath: PartialPath) {
    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: decodeURI(this.prependPath(partialPath, 'upload')),
        Body: ''
      })
    )
  }

  async presignUrl(partialPath: PartialPath, expiresIn = 604800) {
    let fullPath: string | undefined = undefined
    if (partialPath.startsWith('/build/')) {
      const filename = partialPath.slice('/build/'.length)
      fullPath = this.prependPath(filename, 'build')
    } else {
      // Important to decodeURI so `getSignedUrl` doesn't double encode e.g. local|123/avatars/123.jpg
      fullPath = this.prependPath(partialPath)
    }
    const key = decodeURI(fullPath)
    const command = new GetObjectCommand({Bucket: this.bucket, Key: key})
    const encodedUri = await getSignedUrl(this.s3, command, {
      expiresIn
    })
    return encodedUri
  }
}
