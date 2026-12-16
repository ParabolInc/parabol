import type {HttpRequest, HttpResponse} from 'uWebSockets.js'
import {PassThrough} from 'stream'
import {verifyUserAssetUploadToken} from './fileStorage/directUploadToken'
import getFileStoreManager from './fileStorage/getFileStoreManager'
import LocalFileStoreManager, {
  DirectUploadExistsError,
  DirectUploadSizeError,
  DirectUploadTimeoutError,
  LOCAL_FILE_UPLOAD_TOKEN_HEADER
} from './fileStorage/LocalFileStoreManager'
import uWSAsyncHandler from './graphql/uWSAsyncHandler'

const readBody = (res: HttpResponse) => {
  const body = new PassThrough()
  // the write that consumes the body reports its failure; until it starts, an abort must not go unheard
  body.on('error', () => {})
  res.onData((chunk, isLast) => {
    // uWS frees the chunk when this callback returns
    const isWritable = body.write(Buffer.from(new Uint8Array(chunk)))
    if (isLast) {
      body.end()
    } else if (!isWritable) {
      res.pause()
      body.once('drain', () => res.resume())
    }
  })
  res.onAborted(() => {
    body.destroy(new Error('Upload aborted'))
  })
  return body
}

export const localFileUploadHandler = uWSAsyncHandler(
  async (res: HttpResponse, req: HttpRequest) => {
    const claims = verifyUserAssetUploadToken(req.getHeader(LOCAL_FILE_UPLOAD_TOKEN_HEADER))
    const contentLength = Number(req.getHeader('content-length'))
    if (!claims) {
      res.writeStatus('401 Unauthorized').end()
      return
    }
    if (contentLength !== claims.size) {
      res.writeStatus('400 Bad Request').end()
      return
    }
    const body = readBody(res)
    const manager = await getFileStoreManager()
    if (res.aborted) {
      body.destroy()
      return
    }
    if (!(manager instanceof LocalFileStoreManager)) {
      body.destroy()
      res.writeStatus('404 Not Found').end()
      return
    }
    try {
      await manager.writeDirectUpload(claims.key, claims.size, body)
    } catch (e) {
      if (res.aborted) return
      if (e instanceof DirectUploadExistsError) {
        res.writeStatus('409 Conflict').end()
        return
      }
      if (e instanceof DirectUploadSizeError) {
        res.writeStatus('400 Bad Request').end()
        return
      }
      if (e instanceof DirectUploadTimeoutError) {
        res.writeStatus('408 Request Timeout').end()
        return
      }
      throw e
    }
    if (res.aborted) return
    res.writeStatus('201 Created').end()
  }
)
