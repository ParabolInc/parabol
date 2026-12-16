import fs from 'fs'
import ms from 'ms'
import makeAppURL from 'parabol-client/utils/makeAppURL'
import path from 'path'
import {type Readable, Transform} from 'stream'
import {pipeline} from 'stream/promises'
import appOrigin from '../appOrigin'
import {Logger} from '../utils/Logger'
import {USER_ASSET_UPLOAD_LIFETIME_MS} from './directUploadToken'
import FileStoreManager, {
  type FileAssetDir,
  type PartialPath,
  type PutFileOptions
} from './FileStoreManager'

export const LOCAL_FILE_UPLOAD_ROUTE = '/self-hosted-upload'
export const LOCAL_FILE_UPLOAD_TOKEN_HEADER = 'x-upload-token'

export class DirectUploadSizeError extends Error {}
export class DirectUploadExistsError extends Error {}
export class DirectUploadTimeoutError extends Error {}

const DIRECT_UPLOAD_WRITE_LIMIT_MS = ms('1h')

export default class LocalFileStoreManager extends FileStoreManager {
  baseUrl = makeAppURL(appOrigin, 'self-hosted')
  constructor() {
    super()
    const {PROTO, HOST} = process.env
    if (!PROTO || !HOST) {
      throw new Error('Env Vars PROTO and HOST must be set if FILE_STORE_PROVIDER=local')
    }
  }

  protected async putFile(file: ArrayBufferLike, fullPath: string, _options?: PutFileOptions) {
    const fsAbsLocation = path.join(process.cwd(), fullPath)
    await fs.promises.mkdir(path.dirname(fsAbsLocation), {recursive: true})
    await fs.promises.writeFile(fsAbsLocation, Buffer.from(file) as any)
  }

  prependPath(partialPath: string, assetDir: FileAssetDir = 'store'): string {
    return path.join('self-hosted', assetDir === 'upload' ? '.upload' : '', partialPath)
  }

  getPublicFileLocation(fullPath: string): string {
    return makeAppURL(appOrigin, fullPath)
  }

  async copyFile(oldKey: PartialPath, newKey: PartialPath) {
    const oldFullPath = this.prependPath(oldKey)
    const newFullPath = this.prependPath(newKey)
    await fs.promises.mkdir(path.dirname(newFullPath), {recursive: true})
    await fs.promises.copyFile(oldFullPath, newFullPath)
    return makeAppURL(appOrigin, `/assets/${newKey}`)
  }

  async getFileSize(partialPath: PartialPath) {
    const {size} = await fs.promises.stat(this.prependPath(partialPath))
    return size
  }

  async moveFile(
    oldKey: PartialPath,
    newKey: PartialPath,
    fromAssetDir: FileAssetDir = 'store'
  ): Promise<void> {
    const newFullPath = this.prependPath(newKey)
    await fs.promises.mkdir(path.dirname(newFullPath), {recursive: true})
    await fs.promises.rename(this.prependPath(oldKey, fromAssetDir), newFullPath)
  }

  async putBuildFile() {
    Logger.warn(
      'Cannot call `putBuildFile` when using Local File Storage. The build files are already there'
    )
    return ''
  }

  async checkExists(partialPath: string, assetDir?: FileAssetDir) {
    const fullPath = this.prependPath(partialPath, assetDir)
    try {
      await fs.promises.access(fullPath)
      return true
    } catch {
      return false
    }
  }

  async createDirectUpload(_partialPath: PartialPath, _size: number, uploadToken: string) {
    void this.removeExpiredUploads().catch(Logger.warn)
    return {
      url: makeAppURL(appOrigin, LOCAL_FILE_UPLOAD_ROUTE),
      headers: {[LOCAL_FILE_UPLOAD_TOKEN_HEADER]: uploadToken}
    }
  }

  private async removeExpiredUploads() {
    const entries = await fs.promises
      .readdir(this.prependPath('', 'upload'), {recursive: true, withFileTypes: true})
      .catch((e: NodeJS.ErrnoException) => {
        if (e.code === 'ENOENT') return []
        throw e
      })
    const expiredBefore = Date.now() - USER_ASSET_UPLOAD_LIFETIME_MS
    await Promise.all(
      entries
        .filter((entry) => entry.isFile())
        .map(async (entry) => {
          const filePath = path.join(entry.parentPath, entry.name)
          const stats = await fs.promises.stat(filePath).catch(() => null)
          if (stats && stats.mtimeMs < expiredBefore) await fs.promises.rm(filePath, {force: true})
        })
    )
  }

  async writeDirectUpload(partialPath: PartialPath, size: number, body: Readable) {
    const uploadPath = this.prependPath(partialPath, 'upload')
    const existingCopies = await Promise.all([
      this.checkExists(partialPath),
      this.checkExists(partialPath, 'upload')
    ])
    if (existingCopies.includes(true)) {
      throw new DirectUploadExistsError(`${partialPath} already exists`)
    }
    await fs.promises.mkdir(path.dirname(uploadPath), {recursive: true})
    const partPath = `${uploadPath}.part`
    const part = await fs.promises.open(partPath, 'wx').catch((e: NodeJS.ErrnoException) => {
      throw e.code === 'EEXIST' ? new DirectUploadExistsError(`${partialPath} is being sent`) : e
    })
    let receivedBytes = 0
    const countBytes = new Transform({
      transform(chunk: Buffer, _encoding, callback) {
        receivedBytes += chunk.byteLength
        if (receivedBytes > size) {
          callback(new DirectUploadSizeError(`More than ${size} bytes`))
          return
        }
        callback(null, chunk)
      }
    })
    try {
      await pipeline(body, countBytes, part.createWriteStream(), {
        signal: AbortSignal.timeout(DIRECT_UPLOAD_WRITE_LIMIT_MS)
      }).catch((e: Error) => {
        throw e.name === 'AbortError' ? new DirectUploadTimeoutError(e.message) : e
      })
      if (receivedBytes !== size) {
        throw new DirectUploadSizeError(`Expected ${size} bytes but received ${receivedBytes}`)
      }
      await fs.promises.link(partPath, uploadPath).catch((e: NodeJS.ErrnoException) => {
        throw e.code === 'EEXIST' ? new DirectUploadExistsError(`${partialPath} already exists`) : e
      })
    } finally {
      await part.close().catch(() => {})
      await fs.promises.rm(partPath, {force: true})
    }
  }

  async readUpload(partialPath: PartialPath, byteCount: number) {
    const file = await fs.promises
      .open(this.prependPath(partialPath, 'upload'), 'r')
      .catch((e: NodeJS.ErrnoException) => {
        if (e.code === 'ENOENT') return null
        throw e
      })
    if (!file) return null
    try {
      const {size} = await file.stat()
      const buffer = Buffer.alloc(byteCount)
      const {bytesRead} = await file.read(buffer, 0, byteCount, 0)
      return {size, firstBytes: new Uint8Array(buffer.subarray(0, bytesRead))}
    } finally {
      await file.close()
    }
  }

  async closeUpload(partialPath: PartialPath) {
    const uploadPath = this.prependPath(partialPath, 'upload')
    await fs.promises.mkdir(path.dirname(uploadPath), {recursive: true})
    await fs.promises.writeFile(uploadPath, '')
  }

  async cancelUpload(partialPath: PartialPath) {
    return !fs.existsSync(`${this.prependPath(partialPath, 'upload')}.part`)
  }

  async closeMissingUpload(partialPath: PartialPath) {
    const uploadPath = this.prependPath(partialPath, 'upload')
    if (fs.existsSync(`${uploadPath}.part`)) return 'sending' as const
    await fs.promises.mkdir(path.dirname(uploadPath), {recursive: true})
    return fs.promises
      .writeFile(uploadPath, '', {flag: 'wx'})
      .then(() => 'closed' as const)
      .catch((e: NodeJS.ErrnoException) => {
        if (e.code === 'EEXIST') return 'arrived' as const
        throw e
      })
  }

  async presignUrl(partialPath: PartialPath) {
    const fullPath = this.prependPath(partialPath)
    return this.getPublicFileLocation(fullPath)
  }
}
