import AuthToken from '../../database/types/AuthToken'
import type {GQLContext} from '../../graphql/graphql'
import {setLinkedAuthCookie} from '../authCookie'
import {blacklistJWTSession, refreshJWTSession} from '../blacklistJWT'
import checkBlacklistJWT from '../checkBlacklistJWT'
import getRedis from '../getRedis'

afterAll(async () => {
  await getRedis().quit()
})

const userId = 'authCookieUser'

const answerTeamChange = async (sessionToken: AuthToken) => {
  const setCookie = jest.fn()
  const context = {request: {cookieStore: {set: setCookie}}} as unknown as GQLContext
  const nextAuthToken = new AuthToken({sub: userId, tms: ['team1', 'team2']})
  await setLinkedAuthCookie(context, sessionToken, nextAuthToken)
  return {nextAuthToken, setCookie}
}

test('the session keeps working after a team change replaces its cookie', async () => {
  const sessionToken = new AuthToken({sub: userId, tms: ['team1']})
  const {nextAuthToken, setCookie} = await answerTeamChange(sessionToken)
  expect(setCookie).toHaveBeenCalled()
  expect(await checkBlacklistJWT(sessionToken)).toBe(false)
  expect(await checkBlacklistJWT(nextAuthToken)).toBe(false)
})

test.each(['previous', 'next'])(
  'signing out of the %s session ends the sessions before and after a team change',
  async (signedOutSession) => {
    const sessionToken = new AuthToken({sub: userId, tms: ['team1']})
    const {nextAuthToken} = await answerTeamChange(sessionToken)

    await blacklistJWTSession(
      signedOutSession === 'previous' ? sessionToken.jti : nextAuthToken.jti
    )

    expect(await checkBlacklistJWT(sessionToken)).toBe(true)
    expect(await checkBlacklistJWT(nextAuthToken)).toBe(true)
  }
)

test('signing out after a team change and then a refresh ends the session from before the team change', async () => {
  const sessionToken = new AuthToken({sub: userId, tms: ['team1']})
  const {nextAuthToken} = await answerTeamChange(sessionToken)
  const refreshedAuthToken = new AuthToken({sub: userId, tms: ['team1', 'team2', 'team3']})
  await refreshJWTSession(nextAuthToken.jti, refreshedAuthToken.jti, {refreshedAt: Date.now()})

  await blacklistJWTSession(refreshedAuthToken.jti)

  expect(await checkBlacklistJWT(sessionToken)).toBe(true)
})

test('a session that signed out gets no new cookie from a team change', async () => {
  const sessionToken = new AuthToken({sub: userId, tms: ['team1']})
  await blacklistJWTSession(sessionToken.jti)
  const {setCookie} = await answerTeamChange(sessionToken)
  expect(setCookie).not.toHaveBeenCalled()
})
