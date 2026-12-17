import fs from 'fs'
import os from 'os'
import path from 'path'
import {Readable} from 'stream'
import type {PartialPath} from '../FileStoreManager'
import LocalFileStoreManager, {
  DirectUploadExistsError,
  DirectUploadSizeError
} from '../LocalFileStoreManager'

jest.mock('../../appOrigin', () => ({__esModule: true, default: 'https://parabol.test'}))

const originalCwd = process.cwd()
let storeRoot: string

beforeEach(async () => {
  process.env.PROTO = 'https'
  process.env.HOST = 'parabol.test'
  storeRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'local-file-store-'))
  process.chdir(storeRoot)
})

afterEach(async () => {
  process.chdir(originalCwd)
  await fs.promises.rm(storeRoot, {recursive: true, force: true})
})

test('a copied file gets the same access-checked /assets/ URL as an upload', async () => {
  const manager = new LocalFileStoreManager()
  const uploadedUrl = await manager.putUserFile(
    Buffer.from('image'),
    'Page/1/assets/og.png' as PartialPath
  )
  const copiedUrl = await manager.copyFile(
    'Page/1/assets/og.png' as PartialPath,
    'Page/2/assets/og.png' as PartialPath
  )
  expect(uploadedUrl).toBe('https://parabol.test/assets/Page/1/assets/og.png')
  expect(copiedUrl).toBe('https://parabol.test/assets/Page/2/assets/og.png')
  const copied = await fs.promises.readFile(
    path.join(storeRoot, 'self-hosted/Page/2/assets/og.png')
  )
  expect(copied.toString()).toBe('image')
})

test('reports the size of a stored file', async () => {
  const manager = new LocalFileStoreManager()
  await manager.putUserFile(Buffer.from('image'), 'Page/1/assets/og.png' as PartialPath)
  expect(await manager.getFileSize('Page/1/assets/og.png' as PartialPath)).toBe(5)
})

const readStream = (...chunks: string[]) => Readable.from(chunks.map((chunk) => Buffer.from(chunk)))

test('a direct upload goes to the app with the token that finishes it', async () => {
  const manager = new LocalFileStoreManager()
  const directUpload = await manager.createDirectUpload(
    'Page/1/assets/clip.mp4' as PartialPath,
    5,
    'signed'
  )
  expect(directUpload).toEqual({
    url: 'https://parabol.test/self-hosted-upload',
    headers: {'x-upload-token': 'signed'}
  })
})

test('a direct upload waits outside the store at its signed size until it is moved in', async () => {
  const manager = new LocalFileStoreManager()
  const key = 'Page/1/assets/clip.mp4' as PartialPath
  await expect(manager.writeDirectUpload(key, 5, readStream('abc', 'defg'))).rejects.toThrow(
    DirectUploadSizeError
  )
  await expect(manager.writeDirectUpload(key, 5, readStream('abc'))).rejects.toThrow(
    DirectUploadSizeError
  )
  await manager.writeDirectUpload(key, 5, readStream('ab', 'cde'))
  await expect(manager.writeDirectUpload(key, 5, readStream('vwxyz'))).rejects.toThrow(
    DirectUploadExistsError
  )
  expect(await manager.checkExists(key)).toBe(false)
  expect(
    await fs.promises.readdir(path.join(storeRoot, 'self-hosted/.upload/Page/1/assets'))
  ).toEqual(['clip.mp4'])
  const upload = await manager.readUpload(key, 3)
  expect({size: upload?.size, firstBytes: Buffer.from(upload!.firstBytes).toString()}).toEqual({
    size: 5,
    firstBytes: 'abc'
  })
  await manager.moveFile(key, key, 'upload')
  expect(await manager.readUpload(key, 3)).toBeNull()
  expect(await manager.getFileSize(key)).toBe(5)
  await expect(manager.writeDirectUpload(key, 5, readStream('vwxyz'))).rejects.toThrow(
    DirectUploadExistsError
  )
})

test('an upload closed before it arrives takes no upload, and one that arrived first stays', async () => {
  const manager = new LocalFileStoreManager()
  const missing = 'Page/1/assets/missing.mp4' as PartialPath
  const arrived = 'Page/1/assets/arrived.mp4' as PartialPath
  expect(await manager.closeMissingUpload(missing)).toBe('closed')
  await expect(manager.writeDirectUpload(missing, 5, readStream('abcde'))).rejects.toThrow(
    DirectUploadExistsError
  )
  await manager.writeDirectUpload(arrived, 5, readStream('abcde'))
  expect(await manager.closeMissingUpload(arrived)).toBe('arrived')
  const sending = 'Page/1/assets/sending.mp4' as PartialPath
  await fs.promises.writeFile(path.join(storeRoot, `self-hosted/.upload/${sending}.part`), 'ab')
  expect(await manager.closeMissingUpload(sending)).toBe('sending')
  await expect(manager.writeDirectUpload(sending, 5, readStream('abcde'))).rejects.toThrow(
    DirectUploadExistsError
  )
  expect((await manager.readUpload(arrived, 3))?.size).toBe(5)
})

test('a closed upload takes no second upload, and one past its grant is removed on the next start', async () => {
  const manager = new LocalFileStoreManager()
  const key = 'Page/1/assets/clip.mp4' as PartialPath
  const stalePath = path.join(storeRoot, 'self-hosted/.upload/Page/1/assets/stale.mp4')
  const stalePartPath = `${stalePath.replace('stale', 'stalled')}.part`
  await manager.writeDirectUpload(key, 5, readStream('abcde'))
  await manager.closeUpload(key)
  expect((await manager.readUpload(key, 3))?.size).toBe(0)
  await expect(manager.writeDirectUpload(key, 5, readStream('vwxyz'))).rejects.toThrow(
    DirectUploadExistsError
  )
  await fs.promises.writeFile(stalePath, 'old')
  await fs.promises.writeFile(stalePartPath, 'ol')
  const dayAgo = new Date(Date.now() - 25 * 60 * 60 * 1000)
  await fs.promises.utimes(stalePath, dayAgo, dayAgo)
  await fs.promises.utimes(stalePartPath, dayAgo, dayAgo)
  await manager.createDirectUpload('Page/1/assets/next.mp4' as PartialPath, 5, 'signed')
  for (let i = 0; i < 50 && fs.existsSync(stalePath); i++) {
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  expect(fs.existsSync(stalePath)).toBe(false)
  expect(fs.existsSync(stalePartPath)).toBe(false)
  expect((await manager.readUpload(key, 3))?.size).toBe(0)
})
