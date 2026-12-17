import type {HttpRequest, HttpResponse} from 'uWebSockets.js'
import fs from 'fs'
import os from 'os'
import path from 'path'
import {localFileUploadHandler} from '../../localFileUploadHandler'
import {signUserAssetUploadToken} from '../directUploadToken'
import type {PartialPath} from '../FileStoreManager'
import getFileStoreManager from '../getFileStoreManager'
import LocalFileStoreManager from '../LocalFileStoreManager'

jest.mock('../getFileStoreManager', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../../appOrigin', () => ({__esModule: true, default: 'https://parabol.test'}))

const key = 'Page/1/assets/clip.mp4' as PartialPath
const size = 5
const token = signUserAssetUploadToken(
  {sub: 'user', key, size, type: 'video/mp4', name: 'clip.mp4'},
  60
)

const makeRes = (chunks: string[] = [], holdOpen = false) => {
  const handlers: {abort?: () => void; data?: (chunk: ArrayBuffer, isLast: boolean) => void} = {}
  const res = {
    onAborted: (handler: () => void) => {
      handlers.abort = handler
      return res
    },
    onData: (handler: (chunk: ArrayBuffer, isLast: boolean) => void) => {
      handlers.data = handler
      setImmediate(() => {
        chunks.forEach((chunk, idx) => {
          handler(new Uint8Array(Buffer.from(chunk)).buffer, !holdOpen && idx === chunks.length - 1)
        })
      })
      return res
    },
    pause: jest.fn(),
    resume: jest.fn(),
    cork: (thunk: () => void) => thunk(),
    end: jest.fn(),
    close: jest.fn(),
    tryEnd: jest.fn(),
    write: jest.fn(),
    writeHeader: jest.fn(),
    writeStatus: jest.fn(),
    upgrade: jest.fn(),
    getRemoteAddressAsText: jest.fn()
  }
  return {
    res: res as unknown as HttpResponse,
    abort: () => handlers.abort?.(),
    endBody: (chunk: string) => handlers.data?.(new Uint8Array(Buffer.from(chunk)).buffer, true)
  }
}

const makeReq = (headers: Record<string, string>) =>
  ({getHeader: (name: string) => headers[name] ?? ''}) as unknown as HttpRequest

const originalCwd = process.cwd()
let storeRoot: string
let manager: LocalFileStoreManager

beforeEach(async () => {
  process.env.PROTO = 'https'
  process.env.HOST = 'parabol.test'
  storeRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'local-upload-route-'))
  process.chdir(storeRoot)
  manager = new LocalFileStoreManager()
  jest.mocked(getFileStoreManager).mockResolvedValue(manager)
})

afterEach(async () => {
  process.chdir(originalCwd)
  await fs.promises.rm(storeRoot, {recursive: true, force: true})
})

const put = async (headers: Record<string, string>, chunks: string[]) => {
  const {res} = makeRes(chunks)
  await localFileUploadHandler(res, makeReq(headers))
  return res.status
}

test('the signed size is stored once, out of the store until it is finished', async () => {
  const headers = {'x-upload-token': token, 'content-length': String(size)}
  expect(await put(headers, ['ab', 'cde'])).toBe('201 Created')
  expect(await manager.readUpload(key, size)).toEqual({
    size,
    firstBytes: new Uint8Array(Buffer.from('abcde'))
  })
  expect(await manager.checkExists(key)).toBe(false)
  expect(await put(headers, ['vwxyz'])).toBe('409 Conflict')
})

test('a second PUT with one token is refused while the first is still being sent', async () => {
  const headers = {'x-upload-token': token, 'content-length': String(size)}
  const first = makeRes(['ab'], true)
  const firstHandled = localFileUploadHandler(first.res, makeReq(headers))
  const partPath = path.join(storeRoot, `self-hosted/.upload/${key}.part`)
  for (let tries = 0; tries < 50 && !fs.existsSync(partPath); tries++) {
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  expect(await put(headers, ['vwxyz'])).toBe('409 Conflict')
  expect(await manager.closeMissingUpload(key)).toBe('sending')
  first.endBody('cde')
  await firstHandled
  expect(first.res.status).toBe('201 Created')
  expect(await manager.readUpload(key, size)).toEqual({
    size,
    firstBytes: new Uint8Array(Buffer.from('abcde'))
  })
})

test('a bad token, a length other than the signed size, or a longer body stores nothing', async () => {
  expect(await put({'x-upload-token': 'forged', 'content-length': '5'}, ['abcde'])).toBe(
    '401 Unauthorized'
  )
  expect(await put({'x-upload-token': token, 'content-length': '6'}, ['abcdef'])).toBe(
    '400 Bad Request'
  )
  expect(await put({'x-upload-token': token, 'content-length': '5'}, ['abc', 'def'])).toBe(
    '400 Bad Request'
  )
  expect(await manager.readUpload(key, size)).toBeNull()
})

test('a PUT dropped before the store is ready writes nothing and leaves the server running', async () => {
  const req = makeReq({'x-upload-token': token, 'content-length': String(size)})
  const writeDirectUpload = jest.spyOn(manager, 'writeDirectUpload')
  let resolveManager: (value: LocalFileStoreManager) => void = () => {}
  jest.mocked(getFileStoreManager).mockReturnValue(
    new Promise((resolve) => {
      resolveManager = resolve
    })
  )
  const {res, abort} = makeRes()
  const handled = localFileUploadHandler(res, req)
  abort()
  await new Promise((resolve) => setImmediate(resolve))
  resolveManager(manager)
  await handled
  expect(writeDirectUpload).not.toHaveBeenCalled()
  expect(res.aborted).toBe(true)
})
