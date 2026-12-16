import AuthToken from '../../../../../database/types/AuthToken'
import {toEpochSeconds} from '../../../../../utils/epochTime'
import type {GQLContext} from '../../../../graphql'
import addTeamToAuthToken from '../addTeamToAuthToken'

const mockPublish = jest.fn()
jest.mock('../../../../../utils/publish', () => ({
  __esModule: true,
  default: (...args: unknown[]) => mockPublish(...args)
}))

const viewerId = 'newTeamViewer'

const join = async (
  authToken: AuthToken,
  teamIdsInDatabase: string[],
  apiAccess: Partial<Pick<GQLContext, 'resourceGrants'>> = {}
) => {
  const setCookie = jest.fn()
  const context = {
    authToken,
    ...apiAccess,
    request: {cookieStore: {set: setCookie}},
    dataLoader: {
      clearAll: jest.fn(),
      get: (loaderName: string) => ({
        load: async () => (loaderName === 'teamIdsByUserId' ? teamIdsInDatabase : null)
      })
    }
  } as unknown as GQLContext
  await addTeamToAuthToken(context, 'newTeam')
  const publishedTeamIds = mockPublish.mock.calls
    .filter(([, , payloadName]) => payloadName === 'AuthTokenPayload')
    .map(([, userId, , {tms}]) => ({userId, tms}))
  return {nextAuthToken: context.authToken, setCookie, publishedTeamIds}
}

test('a session that joins a team is signed with the teams in the database, so a team it lost stays lost', async () => {
  const authToken = new AuthToken({sub: viewerId, tms: ['lostTeam', 'keptTeam']})
  const teamIdsInDatabase = ['keptTeam', 'newTeam']

  const {nextAuthToken, setCookie, publishedTeamIds} = await join(authToken, teamIdsInDatabase)

  expect(nextAuthToken.tms).toEqual(teamIdsInDatabase)
  expect(nextAuthToken.jti).not.toBe(authToken.jti)
  expect(setCookie).toHaveBeenCalled()
  expect(publishedTeamIds).toEqual([{userId: viewerId, tms: teamIdsInDatabase}])
})

test('the token a socket shares gets the new teams in place', async () => {
  const authToken = new AuthToken({sub: viewerId, tms: ['keptTeam']})

  await join(authToken, ['keptTeam', 'newTeam'])

  expect(authToken.tms).toEqual(['keptTeam', 'newTeam'])
})

test('an impersonation that joins a team stays an impersonation that ends when it would have', async () => {
  const exp = toEpochSeconds(new Date()) + 60
  const authToken = new AuthToken({
    sub: viewerId,
    tms: [],
    rol: 'impersonate',
    act: {sub: 'staffMember'},
    exp
  })

  const {nextAuthToken} = await join(authToken, ['newTeam'])

  expect(nextAuthToken).toMatchObject({rol: 'impersonate', act: {sub: 'staffMember'}, exp})
})

test('an access token limited to some teams only adds the new team, and the browser gets every team in the database', async () => {
  const authToken = new AuthToken({
    sub: viewerId,
    tms: ['grantedTeam'],
    aud: 'action-pat',
    scope: ['TEAMS_WRITE']
  })
  const teamIdsInDatabase = ['grantedTeam', 'otherTeam', 'newTeam']

  const {nextAuthToken, setCookie, publishedTeamIds} = await join(authToken, teamIdsInDatabase, {
    resourceGrants: {} as GQLContext['resourceGrants']
  })

  expect(nextAuthToken).toMatchObject({
    tms: ['grantedTeam', 'newTeam'],
    aud: 'action-pat',
    scope: ['TEAMS_WRITE']
  })
  expect(setCookie).not.toHaveBeenCalled()
  expect(publishedTeamIds).toEqual([{userId: viewerId, tms: teamIdsInDatabase}])
})

test('an access token that joins an archived team does not get it, because only active teams count', async () => {
  const authToken = new AuthToken({
    sub: viewerId,
    tms: ['grantedTeam'],
    aud: 'action-pat',
    scope: ['TEAMS_WRITE']
  })
  // the database's list of active teams leaves out the archived team that was just joined
  const activeTeamIds = ['grantedTeam', 'otherTeam']

  const {nextAuthToken} = await join(authToken, activeTeamIds, {
    resourceGrants: {} as GQLContext['resourceGrants']
  })

  expect(nextAuthToken.tms).toEqual(['grantedTeam'])
})
