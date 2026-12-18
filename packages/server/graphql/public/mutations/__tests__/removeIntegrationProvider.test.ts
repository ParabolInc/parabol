import type {GraphQLResolveInfo} from 'graphql'
import IntegrationProviderId from 'parabol-client/shared/gqlIds/IntegrationProviderId'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import upsertIntegrationProvider from '../../../../postgres/queries/upsertIntegrationProvider'
import type {GQLContext} from '../../../graphql'
import removeIntegrationProvider from '../removeIntegrationProvider'

jest.mock('../../../../utils/publish', () => ({__esModule: true, default: jest.fn()}))

const pg = getKysely()
const orgId = `removeProviderOrg|${generateUID()}`
const teamId = `removeProviderTeam|${generateUID()}`
const userId = `removeProviderUser|${generateUID()}`
let providerId: number

const resolve = removeIntegrationProvider
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values({
      id: userId,
      email: `${userId}@example.com`,
      picture: 'https://example.com/pic.png',
      preferredName: userId
    })
    .execute()
  await pg.insertInto('Organization').values({id: orgId, name: 'Remove Provider Org'}).execute()
  await pg.insertInto('Team').values({id: teamId, name: 'Remove Provider Team', orgId}).execute()
  providerId = await upsertIntegrationProvider({
    service: 'mattermost',
    authStrategy: 'sharedSecret',
    scope: 'org',
    orgId,
    teamId: null,
    serverBaseUrl: 'https://mattermost.example.com'
  })
  const {id: integrationId} = await pg
    .insertInto('Integration')
    .values({
      userId,
      providerId,
      service: 'mattermost',
      providerUserId: 'channel1',
      accessToken: 'token1',
      meta: {channelName: 'Town Square'}
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  await pg
    .insertInto('NotificationChannel')
    .values({userId, teamId, service: 'mattermost', integrationId, channelId: 'channel1'})
    .execute()
})

afterAll(async () => {
  await pg.deleteFrom('IntegrationProvider').where('id', '=', providerId).execute()
  await pg.deleteFrom('Team').where('id', '=', teamId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', '=', userId).execute()
})

test("removing an org's Mattermost server unlinks its channels and drops their tokens", async () => {
  const dataLoader = getNewDataLoader('removeIntegrationProvider.test')
  const authToken = {sub: 'superUser1', rol: 'su', tms: []}
  const context = {authToken, dataLoader} as unknown as GQLContext
  try {
    await resolve(
      {},
      {providerId: IntegrationProviderId.join(providerId)},
      context,
      {} as GraphQLResolveInfo
    )
  } finally {
    dataLoader.dispose()
  }
  const provider = await pg
    .selectFrom('IntegrationProvider')
    .select('isActive')
    .where('id', '=', providerId)
    .executeTakeFirstOrThrow()
  const channels = await pg
    .selectFrom('NotificationChannel')
    .select('id')
    .where('teamId', '=', teamId)
    .execute()
  const logins = await pg
    .selectFrom('Integration')
    .select(['isActive', 'accessToken', 'meta'])
    .where('providerId', '=', providerId)
    .execute()
  expect(provider.isActive).toBe(false)
  expect(channels).toEqual([])
  expect(logins).toEqual([{isActive: false, accessToken: null, meta: null}])
})
