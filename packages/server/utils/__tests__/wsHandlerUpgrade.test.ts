import type {HttpRequest, HttpResponse, us_socket_context_t} from 'uWebSockets.js'
import type {UpgradeData} from 'graphql-ws/use/uWebSockets'
import AuthToken from '../../database/types/AuthToken'
import {wsHandler} from '../../wsHandler'
import encodeAuthToken from '../encodeAuthToken'
import getVerifiedAuthToken from '../getVerifiedAuthToken'

jest.mock('../../yoga', () => ({
  extractPersistedOperationId: () => '',
  getPersistedOperation: async () => null,
  yoga: {}
}))

const mockRedisValues = new Map<string, string>()
jest.mock('../getRedis', () => ({
  __esModule: true,
  default: () => ({
    mget: async (...keys: string[]) => keys.map((key) => mockRedisValues.get(key) ?? null)
  })
}))

const mockGetActiveTeamIds = jest.fn<Promise<string[]>, [string]>()
jest.mock('../../postgres/queries/getActiveTeamIds', () => ({
  __esModule: true,
  default: (userId: string) => mockGetActiveTeamIds(userId)
}))

const VIEWER_ID = 'upgradingViewer'
jest.mock('../../postgres/getKysely', () => {
  const mockUserQuery = {
    select: () => mockUserQuery,
    where: () => mockUserQuery,
    executeTakeFirst: async () => ({
      id: 'upgradingViewer',
      inactive: false,
      lastSeenAt: new Date(),
      email: 'upgrading@example.com'
    })
  }
  return {__esModule: true, default: () => ({selectFrom: () => mockUserQuery})}
})

const SERVER_COOKIE = '__Host-Http-authToken='
// written out, because it must match the records of tokens issued before a deploy
const lostTeamKey = (teamId: string) => `jwt:team:${VIEWER_ID}:${teamId}`

// the upgrade of a GraphQL socket opened with a session cookie, like a browser tab's
const upgrade = async (authToken: AuthToken) => {
  const headers: Record<string, string> = {
    upgrade: 'websocket',
    cookie: `${SERVER_COOKIE}${encodeAuthToken(authToken)}`,
    'sec-websocket-key': 'dGhlIHNhbXBsZSBub25jZQ==',
    'sec-websocket-protocol': 'graphql-transport-ws'
  }
  const setCookies: string[] = []
  let upgradeData: UpgradeData | undefined
  const res = {
    getProxiedRemoteAddressAsText: () => new ArrayBuffer(0),
    getRemoteAddressAsText: () => new TextEncoder().encode('127.0.0.1').buffer,
    onAborted: () => res,
    cork: (callback: () => void) => {
      callback()
      return res
    },
    writeStatus: () => res,
    writeHeader: (name: string, value: string) => {
      if (name === 'set-cookie') setCookies.push(value)
      return res
    },
    upgrade: (data: UpgradeData) => {
      upgradeData = data
    },
    end: () => res
  }
  const req = {
    getHeader: (name: string) => headers[name] ?? '',
    forEach: (callback: (key: string, value: string) => void) => {
      Object.entries(headers).forEach(([key, value]) => callback(key, value))
    },
    getMethod: () => 'get',
    getUrl: () => '/',
    getQuery: () => ''
  }
  await wsHandler.upgrade!(
    res as unknown as HttpResponse,
    req as unknown as HttpRequest,
    {} as us_socket_context_t
  )
  const newCookieToken = setCookies
    .find((cookie) => cookie.startsWith(SERVER_COOKIE))
    ?.slice(SERVER_COOKIE.length)
    .split(';')[0]
  return {
    socketToken: upgradeData?.authToken,
    newCookie: newCookieToken ? getVerifiedAuthToken(newCookieToken) : null
  }
}

beforeEach(() => {
  mockRedisValues.clear()
})

test('a socket opened with a session from before a team was lost connects without the team and replaces the cookie', async () => {
  const authToken = new AuthToken({sub: VIEWER_ID, tms: ['lostTeam', 'keptTeam']})
  mockRedisValues.set(lostTeamKey('lostTeam'), String(authToken.iat + 1))
  mockGetActiveTeamIds.mockResolvedValue(['keptTeam'])

  const {socketToken, newCookie} = await upgrade(authToken)

  expect(socketToken?.tms).toEqual(['keptTeam'])
  expect(newCookie?.tms).toEqual(['keptTeam'])
})

test('a cookie that lost a team the database still lists is replaced with a token from the database list', async () => {
  const authToken = new AuthToken({sub: VIEWER_ID, tms: ['keptTeam']})
  mockRedisValues.set(lostTeamKey('keptTeam'), String(authToken.iat + 1))
  mockGetActiveTeamIds.mockResolvedValue(['keptTeam'])

  const {socketToken, newCookie} = await upgrade(authToken)

  expect(newCookie?.tms).toEqual(['keptTeam'])
  expect(socketToken?.tms).toEqual(['keptTeam'])
})

test('a socket opened with a session that lost nothing keeps its cookie', async () => {
  const authToken = new AuthToken({sub: VIEWER_ID, tms: ['keptTeam']})
  mockGetActiveTeamIds.mockResolvedValue(['keptTeam'])

  const {socketToken, newCookie} = await upgrade(authToken)

  expect(socketToken?.tms).toEqual(['keptTeam'])
  expect(newCookie).toBeNull()
})
