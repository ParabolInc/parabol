import {S3Client} from '@aws-sdk/client-s3'
import fetchRetryingTransientErrors from '../../utils/fetchRetryingTransientErrors'
import type FileStoreManager from '../FileStoreManager'
import GCSManager from '../GCSManager'
import S3Manager from '../S3FileStoreManager'

jest.mock('../../utils/fetchRetryingTransientErrors', () => jest.fn())

const mockFetch = jest.mocked(fetchRetryingTransientErrors)
const originalEnv = process.env
const file = Buffer.from('file')

beforeEach(() => {
  process.env = {
    ...originalEnv,
    CDN_BASE_URL: 'https://files.example.com/test',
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
