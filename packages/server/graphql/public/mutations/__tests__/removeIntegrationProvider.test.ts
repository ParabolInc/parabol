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
let providerId: number

const resolve = removeIntegrationProvider
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

beforeAll(async () => {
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
  await pg
    .insertInto('TeamNotificationSettings')
    .values({providerId, teamId, channelId: 'channel1', webhookToken: 'token1'})
    .execute()
})

afterAll(async () => {
  await pg.deleteFrom('TeamNotificationSettings').where('teamId', '=', teamId).execute()
  await pg.deleteFrom('IntegrationProvider').where('id', '=', providerId).execute()
  await pg.deleteFrom('Team').where('id', '=', teamId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
})

test("removing an org's Mattermost server unlinks its channels", async () => {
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
  const channelLinks = await pg
    .selectFrom('TeamNotificationSettings')
    .select('id')
    .where('providerId', '=', providerId)
    .execute()
  expect(provider.isActive).toBe(false)
  expect(channelLinks).toEqual([])
})
