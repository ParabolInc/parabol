import type {GraphQLResolveInfo} from 'graphql'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import upsertIntegrationProvider from '../../../../postgres/queries/upsertIntegrationProvider'
import type {GQLContext} from '../../../graphql'
import linkMattermostChannel from '../linkMattermostChannel'

const pg = getKysely()
const info = {} as GraphQLResolveInfo
const orgId = `linkMattermostOrg|${generateUID()}`
const teamId = `linkMattermostTeam|${generateUID()}`
const channelId = `channel${generateUID()}`
let providerId: number

const resolve = linkMattermostChannel
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

const link = async (webhookToken?: string) => {
  const dataLoader = getNewDataLoader('linkMattermostChannel.test')
  const context = {authToken: {sub: 'user1', tms: [teamId]}, dataLoader} as unknown as GQLContext
  try {
    return await resolve({}, {teamId, channelId, webhookToken}, context, info)
  } finally {
    dataLoader.dispose()
  }
}

const readWebhookToken = async () => {
  const {webhookToken} = await pg
    .selectFrom('TeamNotificationSettings')
    .select('webhookToken')
    .where('providerId', '=', providerId)
    .where('teamId', '=', teamId)
    .where('channelId', '=', channelId)
    .executeTakeFirstOrThrow()
  return webhookToken
}

beforeAll(async () => {
  await pg.insertInto('Organization').values({id: orgId, name: 'Link Mattermost Org'}).execute()
  await pg.insertInto('Team').values({id: teamId, name: 'Link Mattermost Team', orgId}).execute()
  providerId = await upsertIntegrationProvider({
    service: 'mattermost',
    authStrategy: 'sharedSecret',
    scope: 'org',
    orgId,
    serverBaseUrl: 'https://mattermost.example.com'
  })
})

afterAll(async () => {
  await pg.deleteFrom('TeamNotificationSettings').where('teamId', '=', teamId).execute()
  await pg.deleteFrom('IntegrationProvider').where('id', '=', providerId).execute()
  await pg.deleteFrom('Team').where('id', '=', teamId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.destroy()
})

test("links a channel to the org's Mattermost server and keeps its token until a new one is sent", async () => {
  const linked = await link('first-token')
  expect(linked.linkedChannels).toEqual([channelId])
  expect(await readWebhookToken()).toBe('first-token')

  await link()
  expect(await readWebhookToken()).toBe('first-token')

  await link('second-token')
  expect(await readWebhookToken()).toBe('second-token')
})

test('refuses a token longer than the column holds', async () => {
  await expect(link('x'.repeat(256))).rejects.toMatchObject({
    extensions: {code: 'BAD_USER_INPUT'}
  })
})
