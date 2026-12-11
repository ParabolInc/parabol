import type {GraphQLResolveInfo} from 'graphql'
import IntegrationProviderId from 'parabol-client/shared/gqlIds/IntegrationProviderId'
import AuthToken from '../../../../database/types/AuthToken'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import generateUID from '../../../../generateUID'
import waitUntilBlocking from '../../../../postgres/__tests__/waitUntilBlocking'
import getKysely from '../../../../postgres/getKysely'
import upsertIntegrationProvider from '../../../../postgres/queries/upsertIntegrationProvider'
import type {GQLContext} from '../../../graphql'
import addTeamMemberIntegrationAuth from '../addTeamMemberIntegrationAuth'

const mockAuthorize = jest.fn()
jest.mock('../../../../integrations/platform/createOAuth2Manager', () => ({
  __esModule: true,
  default: () => ({authorize: mockAuthorize})
}))
jest.mock('../../../../integrations/invalidateRepoIntegrationsCache', () => ({
  __esModule: true,
  default: jest.fn()
}))
jest.mock('../../../../utils/publish', () => ({__esModule: true, default: jest.fn()}))

const pg = getKysely()
const orgId = `connectOrg|${generateUID()}`
const teamId = `connectTeam|${generateUID()}`
const userId = `connectUser|${generateUID()}`
const info = {} as GraphQLResolveInfo
const provider = {
  service: 'gitlab',
  authStrategy: 'oauth2',
  scope: 'team',
  teamId,
  clientId: 'client',
  clientSecret: 'secret',
  serverBaseUrl: 'https://gitlab.example.com'
} as const
const newServerBaseUrl = 'https://gitlab-new.example.com'
let providerId: number

const resolve = addTeamMemberIntegrationAuth
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

const connect = async () => {
  const dataLoader = getNewDataLoader('addTeamMemberIntegrationAuth.test')
  const authToken = new AuthToken({sub: userId, tms: [teamId]})
  const context = {authToken, dataLoader, socketId: 'socket1'} as GQLContext
  const args = {
    providerId: IntegrationProviderId.join(providerId),
    teamId,
    oauthCodeOrPat: 'code',
    oauthVerifier: null
  }
  try {
    return await resolve({}, args, context, info)
  } finally {
    dataLoader.dispose()
  }
}

const readLogins = () =>
  pg
    .selectFrom('Integration')
    .select(['userId', 'accessToken', 'isActive'])
    .where('providerId', '=', providerId)
    .execute()

const readAssignedTeamIds = async () => {
  const assignments = await pg
    .selectFrom('IntegrationAssignment')
    .innerJoin('Integration', 'Integration.id', 'IntegrationAssignment.integrationId')
    .select('IntegrationAssignment.teamId')
    .where('Integration.providerId', '=', providerId)
    .execute()
  return assignments.map((assignment) => assignment.teamId)
}

const serverChangedError = expect.objectContaining({
  message: 'The server for this integration changed. Please connect again',
  extensions: {code: 'CONFLICT'}
})

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values({
      id: userId,
      email: `${userId}@example.com`,
      picture: 'https://example.com/pic.png',
      preferredName: 'Connect Tester'
    })
    .execute()
  await pg.insertInto('Organization').values({id: orgId, name: 'Connect Org'}).execute()
  await pg.insertInto('Team').values({id: teamId, name: 'Connect Team', orgId}).execute()
})

beforeEach(async () => {
  mockAuthorize.mockResolvedValue({accessToken: 'token', refreshToken: 'refresh', scopes: 'api'})
  providerId = await upsertIntegrationProvider(provider)
})

afterEach(async () => {
  await pg.deleteFrom('IntegrationProvider').where('teamId', '=', teamId).execute()
})

afterAll(async () => {
  await pg.deleteFrom('Team').where('id', '=', teamId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', '=', userId).execute()
  await pg.destroy()
})

test('connecting saves the login, and connecting again after a sign-out reactivates it', async () => {
  const activeLogins = [{userId, accessToken: 'token', isActive: true}]
  await connect()
  expect(await readLogins()).toEqual(activeLogins)
  expect(await readAssignedTeamIds()).toEqual([teamId])

  await upsertIntegrationProvider({...provider, serverBaseUrl: newServerBaseUrl})
  expect(await readLogins()).toEqual([{userId, accessToken: 'token', isActive: false}])

  await connect()
  expect(await readLogins()).toEqual(activeLogins)
  expect(await readAssignedTeamIds()).toEqual([teamId])
})

test.each(['mattermost', 'msTeams'] as const)(
  'connecting a %s webhook, which has no server, saves the connection',
  async (service) => {
    providerId = await upsertIntegrationProvider({
      service,
      authStrategy: 'webhook',
      scope: 'team',
      teamId,
      webhookUrl: 'https://chat.example.com/hooks/abc'
    })

    await connect()

    expect(await readLogins()).toEqual([{userId, accessToken: null, isActive: true}])
    expect(await readAssignedTeamIds()).toEqual([teamId])
  }
)

test('a login is not saved if the server changed while the user was signing in', async () => {
  mockAuthorize.mockImplementation(async () => {
    await upsertIntegrationProvider({...provider, serverBaseUrl: newServerBaseUrl})
    return {accessToken: 'token', refreshToken: 'refresh', scopes: 'api'}
  })

  await expect(connect()).rejects.toThrow(serverChangedError)
  expect(await readLogins()).toEqual([])
})

test('a login waits for a server change in progress, then is not saved', async () => {
  let login: Promise<unknown> | undefined
  await pg.transaction().execute(async (trx) => {
    await trx
      .updateTable('IntegrationProvider')
      .set({serverBaseUrl: newServerBaseUrl})
      .where('id', '=', providerId)
      .execute()
    login = connect().catch((e) => e)
    await waitUntilBlocking(trx)
  })

  expect(await login).toEqual(serverChangedError)
  expect(await readLogins()).toEqual([])
})
