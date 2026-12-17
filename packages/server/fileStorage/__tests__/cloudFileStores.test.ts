import {S3Client} from '@aws-sdk/client-s3'
import fetchRetryingTransientErrors from '../../utils/fetchRetryingTransientErrors'
import type FileStoreManager from '../FileStoreManager'
import GCSManager from '../GCSManager'
import S3Manager from '../S3FileStoreManager'

jest.mock('../../utils/fetchRetryingTransientErrors', () => jest.fn())
const mockRedisValues = new Map<string, string>()
jest.mock('../../utils/getRedis', () => ({
  __esModule: true,
  default: () => ({
    get: async (key: string) => mockRedisValues.get(key) ?? null,
    set: async (key: string, value: string) => mockRedisValues.set(key, value),
    del: async (key: string) => mockRedisValues.delete(key)
  })
}))

const mockFetch = jest.mocked(fetchRetryingTransientErrors)
const originalEnv = process.env
const file = Buffer.from('file')

beforeEach(() => {
  process.env = {
    ...originalEnv,
    CDN_BASE_URL: 'https://files.example.com/test',
    PROTO: 'https',
    HOST: 'parabol.test',
    AWS_REGION: 'us-east-1',
    AWS_S3_BUCKET: 'bucket',
    GOOGLE_GCS_BUCKET: 'bucket',
    GOOGLE_CLOUD_CLIENT_EMAIL: 'store@example.com',
    GOOGLE_CLOUD_PRIVATE_KEY: 'key',
    GOOGLE_CLOUD_PRIVATE_KEY_ID: 'keyId'
  }
})

afterEach(() => {
  process.env = originalEnv
})

test('S3 gives a user file the type it was passed and a build file the type of its extension', async () => {
  const send = jest.spyOn(S3Client.prototype, 'send').mockImplementation(async () => {})
  const store: FileStoreManager = new S3Manager()
  await store.putUserFile(file, 'Page/1/assets/page.html')
  await store.putBuildFile(file, 'page.html')
  expect(send.mock.calls.map(([command]) => command.input)).toMatchObject([
    {
      Key: 'test/store/Page/1/assets/page.html',
      ContentType: 'application/octet-stream',
      ContentDisposition: 'attachment'
    },
    {Key: 'test/build/page.html', ContentType: 'text/html'}
  ])
})

test('GCS gives a user file the type it was passed and a build file the type of its extension', async () => {
  mockFetch.mockImplementation(async () => new Response())
  const store: FileStoreManager = new GCSManager()
  await store.putUserFile(file, 'Page/1/assets/page.html')
  await store.putBuildFile(file, 'page.html')
  const uploads = mockFetch.mock.calls.filter(([url]) => String(url).includes('/upload/'))
  const [userFileOptions, buildFileOptions] = uploads.map(([, options]) => options)
  expect(String(userFileOptions?.body)).toContain(
    'Content-Type: application/octet-stream\r\n\r\nfile'
  )
  expect(buildFileOptions?.headers).toMatchObject({'Content-Type': 'text/html'})
})

test('GCS starts a resumable session of the signed size for the app origin and hands back its URL', async () => {
  const sessionUrl = 'https://storage.googleapis.com/upload/storage/v1/b/bucket/o?upload_id=abc'
  mockFetch.mockImplementation(async () => new Response(null, {headers: {Location: sessionUrl}}))
  const store = new GCSManager()
  const upload = await store.createDirectUpload('Page/1/assets/clip.mp4', 1234)
  const [url, options] = mockFetch.mock.calls.at(-1)!
  const startUrl = new URL(String(url))
  expect(startUrl.searchParams.get('uploadType')).toBe('resumable')
  expect(startUrl.searchParams.get('ifGenerationMatch')).toBe('0')
  expect(startUrl.searchParams.get('name')).toBe('test/upload/Page/1/assets/clip.mp4')
  expect(options).toMatchObject({
    method: 'POST',
    headers: {
      'X-Upload-Content-Type': 'video/mp4',
      'X-Upload-Content-Length': '1234',
      Origin: expect.stringMatching(/^https?:\/\//)
    }
  })
  expect(JSON.parse(String(options?.body))).toEqual({
    contentType: 'video/mp4',
    contentDisposition: 'attachment'
  })
  expect(upload).toEqual({url: sessionUrl, headers: {'Content-Type': 'video/mp4'}})
  mockFetch.mockImplementationOnce(async () => new Response(null, {status: 503}))
  expect(await store.cancelUpload('Page/1/assets/clip.mp4')).toBe(false)
  expect(mockRedisValues.size).toBe(1)
  mockFetch.mockClear()
  mockFetch
    .mockImplementationOnce(async () => new Response(null, {status: 499}))
    .mockImplementationOnce(async () => new Response('{}'))
  expect(await store.closeMissingUpload('Page/1/assets/clip.mp4')).toBe('closed')
  expect(mockFetch.mock.calls[0]![0]).toBe(sessionUrl)
  expect(mockFetch.mock.calls[0]![1]).toMatchObject({method: 'DELETE'})
  expect(mockRedisValues.size).toBe(0)
})

test('GCS reads, closes and moves a direct upload in the upload folder', async () => {
  const key = 'Page/1/assets/clip.mp4'
  mockFetch.mockImplementationOnce(
    async () =>
      new Response(Buffer.from('abcd'), {status: 206, headers: {'Content-Range': 'bytes 0-3/1234'}})
  )
  mockFetch.mockImplementation(async () => new Response(null, {status: 404}))
  const store = new GCSManager()
  const upload = await store.readUpload(key, 4)
  expect({size: upload?.size, firstBytes: Buffer.from(upload!.firstBytes).toString()}).toEqual({
    size: 1234,
    firstBytes: 'abcd'
  })
  const [readUrl, readOptions] = mockFetch.mock.calls.at(-1)!
  expect(String(readUrl)).toContain('/o/test%2Fupload%2FPage%2F1%2Fassets%2Fclip.mp4?alt=media')
  expect(readOptions?.headers).toMatchObject({Range: 'bytes=0-3'})
  expect(await store.readUpload(key, 4)).toBeNull()
  mockFetch.mockImplementation(async () => new Response())
  await expect(store.closeUpload(key)).resolves.toBeUndefined()
  const closeUrl = new URL(String(mockFetch.mock.calls.at(-1)![0]))
  expect(closeUrl.searchParams.get('uploadType')).toBe('media')
  expect(closeUrl.searchParams.get('ifGenerationMatch')).toBeNull()
  await store.moveFile(key, key, 'upload')
  expect(String(mockFetch.mock.calls.at(-1)![0])).toContain(
    '/o/test%2Fupload%2FPage%2F1%2Fassets%2Fclip.mp4/moveTo/o/test%2Fstore%2FPage%2F1%2Fassets%2Fclip.mp4'
  )
})

test('S3 signs a PUT that only takes the declared type, size and disposition, and never replaces an object', async () => {
  process.env.AWS_ACCESS_KEY_ID = 'AKIDEXAMPLE'
  process.env.AWS_SECRET_ACCESS_KEY = 'secret'
  const store = new S3Manager()
  const {url, headers} = await store.createDirectUpload('Page/1/assets/clip.mp4', 1234)
  const signedUrl = new URL(url)
  expect(signedUrl.pathname).toBe('/test/upload/Page/1/assets/clip.mp4')
  expect(signedUrl.searchParams.get('X-Amz-Expires')).toBe('900')
  expect(signedUrl.searchParams.get('X-Amz-SignedHeaders')?.split(';')).toEqual(
    expect.arrayContaining([
      'content-disposition',
      'content-length',
      'content-type',
      'host',
      'if-none-match'
    ])
  )
  expect(headers).toEqual({
    'Content-Type': 'video/mp4',
    'Content-Disposition': 'attachment',
    'If-None-Match': '*'
  })
})

test('S3 reads, moves and closes a direct upload with an empty object that its signed PUT cannot replace', async () => {
  const key = 'Page/1/assets/clip.mp4'
  const missing = Object.assign(new Error('missing'), {name: 'NoSuchKey'})
  const send = jest
    .spyOn(S3Client.prototype, 'send')
    .mockImplementationOnce(async () => ({
      Body: {transformToByteArray: async () => new Uint8Array([1, 2, 3, 4, 5])},
      ContentRange: 'bytes 0-3/1234'
    }))
    .mockImplementationOnce(async () => {
      throw missing
    })
    .mockImplementation(async () => ({}))
  const store = new S3Manager()
  expect(await store.readUpload(key, 4)).toEqual({
    size: 1234,
    firstBytes: new Uint8Array([1, 2, 3, 4])
  })
  expect(await store.readUpload(key, 4)).toBeNull()
  await store.moveFile(key, key, 'upload')
  await store.closeUpload(key)
  await store.copyFile(key, 'Page/2/assets/clip.mp4')
  const uploadKey = 'test/upload/Page/1/assets/clip.mp4'
  expect(send.mock.calls.map(([command]) => command.input)).toEqual([
    {Bucket: 'bucket', Key: uploadKey, Range: 'bytes=0-3'},
    {Bucket: 'bucket', Key: uploadKey, Range: 'bytes=0-3'},
    {
      Bucket: 'bucket',
      CopySource: `bucket/${uploadKey}`,
      Key: 'test/store/Page/1/assets/clip.mp4'
    },
    {Bucket: 'bucket', Key: uploadKey},
    {Bucket: 'bucket', Key: uploadKey, Body: ''},
    {
      Bucket: 'bucket',
      CopySource: 'bucket/test/store/Page/1/assets/clip.mp4',
      Key: 'test/store/Page/2/assets/clip.mp4'
    }
  ])
})

test('S3 reads a closed upload as empty and closes a missing one only if nothing arrived first', async () => {
  const key = 'Page/1/assets/clip.mp4'
  const send = jest
    .spyOn(S3Client.prototype, 'send')
    .mockImplementationOnce(async () => {
      throw Object.assign(new Error('range'), {name: 'InvalidRange'})
    })
    .mockImplementationOnce(async () => ({}))
    .mockImplementationOnce(async () => {
      throw Object.assign(new Error('exists'), {name: 'PreconditionFailed'})
    })
    .mockImplementationOnce(async () => {
      throw Object.assign(new Error('in progress'), {name: 'ConditionalRequestConflict'})
    })
  const store = new S3Manager()
  expect(await store.readUpload(key, 4)).toEqual({size: 0, firstBytes: new Uint8Array()})
  expect(await store.closeMissingUpload(key)).toBe('closed')
  expect(await store.closeMissingUpload(key)).toBe('arrived')
  expect(await store.closeMissingUpload(key)).toBe('sending')
  expect(send.mock.calls[1]![0].input).toEqual({
    Bucket: 'bucket',
    Key: 'test/upload/Page/1/assets/clip.mp4',
    Body: '',
    IfNoneMatch: '*'
  })
})

test('GCS reads a closed upload as empty and closes a missing one only if nothing arrived first', async () => {
  const key = 'Page/1/assets/clip.mp4'
  mockFetch
    .mockImplementationOnce(async () => new Response(null, {status: 416}))
    .mockImplementationOnce(async () => new Response('{}'))
    .mockImplementationOnce(async () => new Response(null, {status: 412}))
  const store = new GCSManager()
  expect(await store.readUpload(key, 4)).toEqual({size: 0, firstBytes: new Uint8Array()})
  expect(await store.closeMissingUpload(key)).toBe('closed')
  const closeUrl = new URL(String(mockFetch.mock.calls.at(-1)![0]))
  expect(closeUrl.searchParams.get('ifGenerationMatch')).toBe('0')
  expect(closeUrl.searchParams.get('name')).toBe('test/upload/Page/1/assets/clip.mp4')
  expect(await store.closeMissingUpload(key)).toBe('arrived')
})
