import type {GraphQLResolveInfo} from 'graphql'
import AuthToken from '../../../../database/types/AuthToken'
import {blacklistJWTSession} from '../../../../utils/blacklistJWT'
import checkBlacklistJWT from '../../../../utils/checkBlacklistJWT'
import getRedis from '../../../../utils/getRedis'
import type {GQLContext} from '../../../graphql'
import refreshSession from '../refreshSession'

afterAll(async () => {
  await getRedis().quit()
})

const userId = 'refreshSessionUser'
const info = {} as GraphQLResolveInfo
const resolve = refreshSession
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

const refresh = async (authToken: AuthToken, teamIds: string[], userRol: 'su' | null = null) => {
  const setCookie = jest.fn()
  const loaded = {users: {id: userId, rol: userRol}, teamIdsByUserId: teamIds}
  const context = {
    authToken,
    request: {cookieStore: {set: setCookie}},
    dataLoader: {get: (name: keyof typeof loaded) => ({load: async () => loaded[name]})}
  } as unknown as GQLContext
  await resolve({}, {}, context, info)
  return {nextAuthToken: context.authToken, setCookie}
}

test('a token that already lists the viewer’s teams stays valid, because other tabs share it', async () => {
  const authToken = new AuthToken({sub: userId, tms: ['team2', 'team1']})
  const {nextAuthToken, setCookie} = await refresh(authToken, ['team1', 'team2'])
  expect(await checkBlacklistJWT(authToken)).toBe(false)
  expect(nextAuthToken).toBe(authToken)
  expect(setCookie).not.toHaveBeenCalled()
})

test('a token missing a team the viewer joined is revoked and replaced', async () => {
  const authToken = new AuthToken({sub: userId, tms: ['team1']})
  const {nextAuthToken, setCookie} = await refresh(authToken, ['team1', 'team2'])
  expect(await checkBlacklistJWT(authToken)).toBe(true)
  expect(await checkBlacklistJWT(authToken, true)).toBe(false)
  expect(nextAuthToken!.tms).toEqual(['team1', 'team2'])
  expect(nextAuthToken!.jti).not.toBe(authToken.jti)
  expect(setCookie).toHaveBeenCalled()
})

test('a token listing a team the viewer left is revoked and replaced', async () => {
  const authToken = new AuthToken({sub: userId, tms: ['team1', 'team2']})
  const {nextAuthToken, setCookie} = await refresh(authToken, ['team1'])
  expect(await checkBlacklistJWT(authToken)).toBe(true)
  expect(await checkBlacklistJWT(authToken, true)).toBe(true)
  expect(nextAuthToken!.tms).toEqual(['team1'])
  expect(setCookie).toHaveBeenCalled()
})

test('a token whose role the viewer lost is revoked and replaced', async () => {
  const authToken = new AuthToken({sub: userId, tms: ['team1'], rol: 'su'})
  const {nextAuthToken, setCookie} = await refresh(authToken, ['team1'])
  expect(await checkBlacklistJWT(authToken)).toBe(true)
  expect(await checkBlacklistJWT(authToken, true)).toBe(true)
  expect(nextAuthToken!.rol).toBeNull()
  expect(setCookie).toHaveBeenCalled()
})

test('refreshes of one session that run at once make one session', async () => {
  const authToken = new AuthToken({sub: userId, tms: ['team1']})
  const [firstRefresh, secondRefresh] = await Promise.all([
    refresh(authToken, ['team1', 'team2']),
    refresh(authToken, ['team1', 'team2'])
  ])
  expect(firstRefresh.nextAuthToken!.jti).not.toBe(authToken.jti)
  expect(secondRefresh.nextAuthToken!.jti).toBe(firstRefresh.nextAuthToken!.jti)
})

test('a refresh that runs after its session signed out makes none', async () => {
  const authToken = new AuthToken({sub: userId, tms: ['team1']})
  await blacklistJWTSession(authToken.jti)
  await expect(refresh(authToken, ['team1', 'team2'])).rejects.toMatchObject({
    extensions: {code: 'UNAUTHENTICATED'}
  })
  expect(await checkBlacklistJWT(authToken, true)).toBe(true)
})

test.each([
  {teamChange: 'gained', teamIds: ['team1', 'team2']},
  {teamChange: 'lost', teamIds: []}
])(
  'signing out a session also ends the session it was refreshed into after it $teamChange a team',
  async ({teamIds}) => {
    const authToken = new AuthToken({sub: userId, tms: ['team1']})
    const {nextAuthToken} = await refresh(authToken, teamIds)
    await blacklistJWTSession(authToken.jti)
    expect(await checkBlacklistJWT(nextAuthToken!)).toBe(true)
  }
)

test('signing out the session a refresh made also ends the session it was refreshed from', async () => {
  const authToken = new AuthToken({sub: userId, tms: ['team1']})
  const {nextAuthToken} = await refresh(authToken, ['team1', 'team2'])
  expect(await checkBlacklistJWT(authToken, true)).toBe(false)
  await blacklistJWTSession(nextAuthToken!.jti)
  expect(await checkBlacklistJWT(authToken, true)).toBe(true)
})
