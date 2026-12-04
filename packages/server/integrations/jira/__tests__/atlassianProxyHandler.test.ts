import type {HttpResponse} from 'uWebSockets.js'
import AuthToken from '../../../database/types/AuthToken'
import fetchWithRetry from '../../../utils/fetchWithRetry'
import {atlassianProxyHandler} from '../atlassianProxyHandler'

jest.mock('../../../dataloader/getNewDataLoader', () => ({
  getNewDataLoader: () => ({
    get: () => ({load: async () => ({accessToken: 'token'})}),
    dispose: () => {}
  })
}))
jest.mock('../../../utils/fetchWithRetry', () => jest.fn())

const mockFetchWithRetry = jest.mocked(fetchWithRetry)
const servePlaceholderImage = jest.fn(async () => {})
const authToken = new AuthToken({sub: 'user1', tms: ['team1']})
const avatarUrl = 'https://api.atlassian.com/ex/jira/cloud1/rest/api/3/avatar/1'

const proxyAvatar = async () => {
  const sentResponse = {status: '', headers: {} as Record<string, string>, body: ''}
  const res = {
    writeStatus: (status: string) => {
      sentResponse.status = status
      return res
    },
    writeHeader: (key: string, value: string) => {
      sentResponse.headers[key] = value
      return res
    },
    end: (body: ArrayBuffer) => {
      sentResponse.body = Buffer.from(body).toString()
      return res
    }
  }
  await atlassianProxyHandler(
    res as unknown as HttpResponse,
    authToken,
    'team1',
    encodeURIComponent(avatarUrl),
    servePlaceholderImage
  )
  return sentResponse
}

test.each(['image/png', 'image/svg+xml;charset=UTF-8', 'Image/SVG+XML'])(
  '%s is sent with headers that keep it from running as a page',
  async (contentType) => {
    mockFetchWithRetry.mockResolvedValue(
      new Response('avatar', {
        headers: {'content-type': contentType, 'cache-control': 'max-age=60', etag: '"1"'}
      })
    )
    expect(await proxyAvatar()).toEqual({
      status: '200',
      headers: {
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': 'attachment',
        'Content-Security-Policy': 'sandbox',
        'Cache-Control': 'max-age=60',
        ETag: '"1"'
      },
      body: 'avatar'
    })
    expect(servePlaceholderImage).not.toHaveBeenCalled()
  }
)

test.each([
  {contentType: 'text/html;charset=UTF-8'},
  {contentType: 'application/json'},
  {contentType: 'image/png, text/plain'},
  {contentType: ''}
])('the placeholder is sent instead of "$contentType"', async ({contentType}) => {
  const response = new Response('body', {headers: {'content-type': contentType}})
  const cancel = jest.spyOn(response.body!, 'cancel')
  mockFetchWithRetry.mockResolvedValue(response)
  expect(await proxyAvatar()).toEqual({status: '', headers: {}, body: ''})
  expect(cancel).toHaveBeenCalledTimes(1)
  expect(servePlaceholderImage).toHaveBeenCalledTimes(1)
})
