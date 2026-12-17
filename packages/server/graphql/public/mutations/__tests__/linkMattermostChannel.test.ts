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
const globalOrgId = `linkMattermostGlobalOrg|${generateUID()}`
const globalTeamId = `linkMattermostGlobalTeam|${generateUID()}`
const channelId = `channel${generateUID()}`
const serverBaseUrl = 'https://mattermost.example.com'
const pinnedServerClientId = `linkMattermostPinned${generateUID()}`
const otherServerClientId = `linkMattermostOther${generateUID()}`
const mixedRedirectClientId = `linkMattermostMixed${generateUID()}`
let providerId: number

const resolve = linkMattermostChannel
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

type Credential = {aud: string; client_id?: string}
const pinnedServerPlugin = {aud: 'action-oauth2', client_id: pinnedServerClientId}

const link = async (
  webhookToken?: string,
  credential: Credential = pinnedServerPlugin,
  linkTeamId = teamId
) => {
  const dataLoader = getNewDataLoader('linkMattermostChannel.test')
  const authToken = {sub: 'user1', tms: [linkTeamId], ...credential}
  const context = {authToken, dataLoader} as unknown as GQLContext
  try {
    return await resolve({}, {teamId: linkTeamId, channelId, webhookToken}, context, info)
  } finally {
    dataLoader.dispose()
  }
}

const readChannelLink = (linkTeamId = teamId) =>
  pg
    .selectFrom('TeamNotificationSettings')
    .select(['webhookToken', 'serverBaseUrl'])
    .where('teamId', '=', linkTeamId)
    .where('channelId', '=', channelId)
    .executeTakeFirst()

beforeAll(async () => {
  await pg
    .insertInto('Organization')
    .values([
      {id: orgId, name: 'Link Mattermost Org'},
      {id: globalOrgId, name: 'Link Mattermost Global Org'}
    ])
    .execute()
  await pg
    .insertInto('Team')
    .values([
      {id: teamId, name: 'Link Mattermost Team', orgId},
      {id: globalTeamId, name: 'Link Mattermost Global Team', orgId: globalOrgId}
    ])
    .execute()
  await pg
    .insertInto('OAuthAPIProvider')
    .values([
      {
        clientId: pinnedServerClientId,
        name: 'Parabol for Mattermost',
        redirectUris: [`${serverBaseUrl}/plugins/co.parabol.action/oauth/callback`]
      },
      {
        clientId: otherServerClientId,
        name: 'Parabol for Mattermost',
        redirectUris: [
          'https://other-mattermost.example.com/plugins/co.parabol.action/oauth/callback'
        ]
      },
      {
        clientId: mixedRedirectClientId,
        name: 'Parabol for Mattermost',
        redirectUris: [
          `${serverBaseUrl}/plugins/co.parabol.action/oauth/callback`,
          'http://127.0.0.1/callback'
        ]
      }
    ])
    .execute()
  providerId = await upsertIntegrationProvider({
    service: 'mattermost',
    authStrategy: 'sharedSecret',
    scope: 'org',
    orgId,
    serverBaseUrl
  })
})

afterAll(async () => {
  await pg
    .deleteFrom('TeamNotificationSettings')
    .where('teamId', 'in', [teamId, globalTeamId])
    .execute()
  await pg.deleteFrom('IntegrationProvider').where('id', '=', providerId).execute()
  await pg
    .deleteFrom('OAuthAPIProvider')
    .where('clientId', 'in', [pinnedServerClientId, otherServerClientId, mixedRedirectClientId])
    .execute()
  await pg.deleteFrom('Team').where('id', 'in', [teamId, globalTeamId]).execute()
  await pg.deleteFrom('Organization').where('id', 'in', [orgId, globalOrgId]).execute()
  await pg.destroy()
})

test("links a channel to the org's Mattermost server and keeps its token until a new one is sent", async () => {
  const linked = await link('first-token')
  expect(linked.linkedChannels).toEqual([channelId])
  expect(await readChannelLink()).toEqual({webhookToken: 'first-token', serverBaseUrl})

  await link()
  expect((await readChannelLink())?.webhookToken).toBe('first-token')

  await link('second-token')
  expect((await readChannelLink())?.webhookToken).toBe('second-token')
})

test.each([
  [
    'a plugin registered on another Mattermost server',
    {aud: 'action-oauth2', client_id: otherServerClientId}
  ],
  [
    'a client that can also receive codes elsewhere',
    {aud: 'action-oauth2', client_id: mixedRedirectClientId}
  ],
  ['a Parabol session', {aud: 'action'}],
  ['a personal access token', {aud: 'action-pat'}]
])("refuses a link to the org's Mattermost server from %s", async (_name, credential) => {
  await pg.deleteFrom('TeamNotificationSettings').where('teamId', '=', teamId).execute()
  await expect(link('token', credential)).rejects.toMatchObject({
    extensions: {code: 'FORBIDDEN'}
  })
  expect(await readChannelLink()).toBeUndefined()
})

describe('with only the global Mattermost provider', () => {
  const globalServerBaseUrl = 'https://global-mattermost.example.com'
  let globalProviderId: number | undefined

  beforeAll(async () => {
    const existingGlobal = await pg
      .selectFrom('IntegrationProvider')
      .select('id')
      .where('service', '=', 'mattermost')
      .where('authStrategy', '=', 'sharedSecret')
      .where('scope', '=', 'global')
      .executeTakeFirst()
    if (existingGlobal) return
    globalProviderId = await upsertIntegrationProvider({
      service: 'mattermost',
      authStrategy: 'sharedSecret',
      scope: 'global',
      serverBaseUrl: globalServerBaseUrl,
      sharedSecret: 'global-secret'
    })
  })

  afterAll(async () => {
    if (globalProviderId === undefined) return
    await pg.deleteFrom('TeamNotificationSettings').where('teamId', '=', globalTeamId).execute()
    await pg.deleteFrom('IntegrationProvider').where('id', '=', globalProviderId).execute()
  })

  test('links a channel from a Parabol session as before', async () => {
    const linked = await link(undefined, {aud: 'action'}, globalTeamId)
    expect(linked.linkedChannels).toEqual([channelId])
  })
})

test('refuses a token longer than the column holds', async () => {
  await expect(link('x'.repeat(256))).rejects.toMatchObject({
    extensions: {code: 'BAD_USER_INPUT'}
  })
})
