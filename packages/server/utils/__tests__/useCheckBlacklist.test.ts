import checkBlacklistJWT from '../checkBlacklistJWT'
import {getBlacklistJWTKey, getBlacklistJWTSessionKey} from '../getBlacklistJWTKey'
import {useCheckBlacklist} from '../useCheckBlacklist'

const mockRedisValues = new Map<string, string>()
const mockMget = jest.fn(async (...keys: string[]) =>
  keys.map((key) => mockRedisValues.get(key) ?? null)
)
jest.mock('../getRedis', () => ({
  __esModule: true,
  default: () => ({mget: mockMget})
}))

const userId = 'blacklistUser'
const jti = 'session1'
const iat = 1_000_000
// written out, because it must match the records of tokens issued before a deploy
const lostTeamKey = (teamId: string) => `jwt:team:${userId}:${teamId}`

type TestToken = {sub: string; iat: number; jti: string; tms?: string[]}

beforeEach(() => {
  mockRedisValues.clear()
})

describe.each(['onExecute', 'onSubscribe'] as const)('%s', (hookName) => {
  const checkToken = async (authToken: TestToken, socketId?: string) => {
    const contextValue: {authToken: TestToken | null; socketId?: string} = {authToken, socketId}
    const hooks = useCheckBlacklist() as Record<
      typeof hookName,
      (payload: {args: {contextValue: typeof contextValue}}) => Promise<void>
    >
    await hooks[hookName]({args: {contextValue}})
    return contextValue.authToken
  }

  test('a socket keeps a token whose session another tab refreshed', async () => {
    mockRedisValues.set(getBlacklistJWTSessionKey(jti), 'refreshed:1000000500')
    expect(await checkToken({sub: userId, iat, jti}, 'socket1')).toEqual({sub: userId, iat, jti})
  })

  test('a socket keeps every team of a session another tab refreshed', async () => {
    mockRedisValues.set(getBlacklistJWTSessionKey(jti), 'refreshed:1000000500')
    const authToken = {sub: userId, iat, jti, tms: ['team1', 'team2']}
    expect(await checkToken(authToken, 'socket1')).toEqual({
      sub: userId,
      iat,
      jti,
      tms: ['team1', 'team2']
    })
  })

  test('an HTTP request with a token whose session was refreshed is signed out', async () => {
    mockRedisValues.set(getBlacklistJWTSessionKey(jti), 'refreshed:1000000500')
    expect(await checkToken({sub: userId, iat, jti})).toBeNull()
  })

  test('a socket is signed out when its session signs out', async () => {
    mockRedisValues.set(getBlacklistJWTSessionKey(jti), '1')
    expect(await checkToken({sub: userId, iat, jti}, 'socket1')).toBeNull()
  })

  test('a socket is signed out when every session of its user is ended', async () => {
    mockRedisValues.set(getBlacklistJWTKey(userId), String(iat + 1))
    expect(await checkToken({sub: userId, iat, jti}, 'socket1')).toBeNull()
  })

  test('a token nothing ended stays signed in', async () => {
    expect(await checkToken({sub: userId, iat, jti})).toEqual({sub: userId, iat, jti})
  })

  test('a session loses a team it lost after the token was issued, and keeps its other teams', async () => {
    mockRedisValues.set(lostTeamKey('lostTeam'), String(iat + 1))
    const authToken = {sub: userId, iat, jti, tms: ['lostTeam', 'keptTeam']}
    expect(await checkToken(authToken)).toEqual({sub: userId, iat, jti, tms: ['keptTeam']})
  })

  test('a socket loses the team in the token object its later operations share', async () => {
    mockRedisValues.set(lostTeamKey('lostTeam'), String(iat + 1))
    const authToken = {sub: userId, iat, jti, tms: ['lostTeam', 'keptTeam']}
    const checkedToken = await checkToken(authToken, 'socket1')
    expect(checkedToken).toBe(authToken)
    expect(authToken.tms).toEqual(['keptTeam'])
  })

  test('a token issued once the team was lost keeps it, like the token of someone who rejoined', async () => {
    mockRedisValues.set(lostTeamKey('rejoinedTeam'), String(iat))
    const authToken = {sub: userId, iat, jti, tms: ['rejoinedTeam']}
    expect(await checkToken(authToken)).toEqual({sub: userId, iat, jti, tms: ['rejoinedTeam']})
  })

  test('a token without a team list stays as it is', async () => {
    const authToken = {sub: userId, iat, jti}
    expect(await checkToken(authToken)).toEqual({sub: userId, iat, jti})
  })

  test('a session that lost a team and then ended is signed out', async () => {
    mockRedisValues.set(lostTeamKey('lostTeam'), String(iat + 1))
    mockRedisValues.set(getBlacklistJWTKey(userId), String(iat + 1))
    expect(await checkToken({sub: userId, iat, jti, tms: ['lostTeam']})).toBeNull()
  })
})

test('a session, its ended sessions and each of its teams are read in one round trip', async () => {
  const hooks = useCheckBlacklist() as {
    onExecute: (payload: {args: {contextValue: {authToken: TestToken}}}) => Promise<void>
  }
  await hooks.onExecute({
    args: {contextValue: {authToken: {sub: userId, iat, jti, tms: ['team1', 'team2']}}}
  })
  expect(mockMget).toHaveBeenCalledTimes(1)
  expect(mockMget).toHaveBeenCalledWith(
    getBlacklistJWTKey(userId),
    getBlacklistJWTSessionKey(jti),
    lostTeamKey('team1'),
    lostTeamKey('team2')
  )
})

test('checkBlacklistJWT answers false, not an object, for a session that only lost a team', async () => {
  mockRedisValues.set(lostTeamKey('lostTeam'), String(iat + 1))
  const authToken = {sub: userId, iat, jti, tms: ['lostTeam']}
  expect(await checkBlacklistJWT(authToken)).toBe(false)
  expect(await checkBlacklistJWT(authToken, true)).toBe(false)
})
