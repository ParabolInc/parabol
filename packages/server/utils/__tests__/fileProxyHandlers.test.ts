import type {HttpRequest, HttpResponse} from 'uWebSockets.js'
import {assetProxyHandler} from '../../assetProxyHandler'
import {buildProxyHandler} from '../../buildProxyHandler'
import getFileStoreManager from '../../fileStorage/getFileStoreManager'

const PRESIGNED_URL = 'https://files.example.com/presigned'
const LIFETIME_SECONDS = 3600

const mockRedis = {get: jest.fn(async () => null), set: jest.fn()}
jest.mock('../getRedis', () => ({__esModule: true, default: () => mockRedis}))
const mockPresignUrl = jest.fn(async () => PRESIGNED_URL)
jest.mock('../../fileStorage/getFileStoreManager', () => ({
  __esModule: true,
  default: jest.fn(async () => ({
    presignUrl: mockPresignUrl,
    getPresignedUrlMaxLifetime: async () => LIFETIME_SECONDS
  }))
}))

const request = async (handler: typeof buildProxyHandler, url: string) => {
  const reply = {status: '', location: ''}
  const res = {
    onAborted: () => res,
    cork: (send: () => unknown) => send(),
    writeStatus: (status: string) => {
      reply.status = status
      return res
    },
    writeHeader: (name: string, value: string) => {
      if (name === 'Location') reply.location = value
      return res
    },
    end: () => res
  }
  const req = {getUrl: () => url, getHeader: () => ''}
  await handler(res as unknown as HttpResponse, req as unknown as HttpRequest)
  return reply
}

test.each([
  ['an avatar', 'User/local%7Cabc/picture/a.png', 'User/local|abc/picture/a.png'],
  ['an upload', 'User/aGhostUser/assets/a-b_c.pdf', 'User/aGhostUser/assets/a-b_c.pdf'],
  [
    'an illustration with spaces, encoded and non-ASCII characters in its name',
    'Organization/aGhostOrg/template/my%20caf%C3%A9+100%25%2B.png',
    'Organization/aGhostOrg/template/my café+100%+.png'
  ]
])('/assets caches and presigns the decoded path of %s', async (_file, rawPath, partialPath) => {
  const reply = await request(assetProxyHandler, `/assets/${rawPath}`)
  expect(reply).toEqual({status: '307', location: PRESIGNED_URL})
  expect(mockRedis.get).toHaveBeenCalledWith(`presignedURL:${partialPath}`)
  expect(mockPresignUrl).toHaveBeenCalledWith(partialPath)
})

test.each([
  ['a file', '/build/app_0123456789abcdef0123.js'],
  ['a nested file', '/build/images/foo.png'],
  ['a deeply nested file', '/build/a/b/c/d/foo.png'],
  [
    'a file with spaces, encoded and non-ASCII characters in its name',
    '/build/images/my%20caf%C3%A9+100%25%2B.png'
  ]
])('/build caches and presigns the raw path of %s', async (_file, url) => {
  const reply = await request(buildProxyHandler, url)
  expect(reply).toEqual({status: '307', location: PRESIGNED_URL})
  expect(mockRedis.get).toHaveBeenCalledWith(`presignedBuildURL:${url}`)
  expect(mockPresignUrl).toHaveBeenCalledWith(url, LIFETIME_SECONDS)
})

const expectRefusal = async (handler: typeof buildProxyHandler, url: string) => {
  expect(await request(handler, url)).toEqual({status: '404', location: ''})
  expect(mockRedis.get).not.toHaveBeenCalled()
  expect(getFileStoreManager).not.toHaveBeenCalled()
}

describe.each([
  ['/assets/User/local|abc/picture/', assetProxyHandler],
  ['/build/images/', buildProxyHandler]
])('%s', (directory, handler) => {
  test.each([
    ['an empty segment', ''],
    ['a dot', '.'],
    ['a dot-dot', '..'],
    ['an encoded dot-dot', '%2e%2e'],
    ['a dot-dot encoded twice', '%252e%252e'],
    ['an encoded slash', 'a%2Fb.png'],
    ['a slash encoded twice', 'a%252Fb.png'],
    ['an encoded backslash', 'a%5Cb.png'],
    ['an encoded ?', 'a%3Fb.png'],
    ['an encoded #', 'a%23b.png'],
    ['an encoded control character', 'a%0Ab.png'],
    ['a malformed escape', 'a%zzb.png']
  ])('refuses %s before it uses Redis or the file store', async (_name, name) => {
    await expectRefusal(handler, directory + name)
  })
})

test('/assets refuses more than 4 segments', async () => {
  await expectRefusal(assetProxyHandler, '/assets/User/local|abc/picture/a/b.png')
})
