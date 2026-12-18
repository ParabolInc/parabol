import {readFileSync} from 'node:fs'
import path from 'node:path'
import {addResolversToSchema} from '@graphql-tools/schema'
import {buildSchema, execute, parse} from 'graphql'
import toTeamMemberId from '../../../../../client/utils/relay/toTeamMemberId'
import AuthToken from '../../../../database/types/AuthToken'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import upsertIntegrationProvider from '../../../../postgres/queries/upsertIntegrationProvider'
import composeResolvers from '../../../composeResolvers'
import permissions from '../../permissions'
import LinkMattermostChannelPayload from '../../types/LinkMattermostChannelPayload'
import UnlinkMattermostChannelPayload from '../../types/UnlinkMattermostChannelPayload'
import linkMattermostChannel from '../linkMattermostChannel'
import setNotificationWay from '../setNotificationWay'
import unlinkMattermostChannel from '../unlinkMattermostChannel'

// rootSchema loads its resolvers with webpack's require.context, so compose the parts this test needs onto the built SDL
const typeDefs = buildSchema(readFileSync(path.join(__dirname, '../../schema.graphql'), 'utf8'))
const schema = addResolversToSchema({
  schema: typeDefs,
  resolvers: composeResolvers(
    {
      Mutation: {linkMattermostChannel, unlinkMattermostChannel, setNotificationWay},
      LinkMattermostChannelPayload,
      UnlinkMattermostChannelPayload
    },
    permissions,
    typeDefs
  ),
  inheritResolversFromInterfaces: true
})

const pg = getKysely()
const uid = generateUID()
const orgId = `linkMattermostOrg|${uid}`
const teamId = `linkMattermostTeam|${uid}`
const globalOrgId = `linkMattermostGlobalOrg|${uid}`
const globalTeamId = `linkMattermostGlobalTeam|${uid}`
const viewerId = `linkMattermostViewer|${uid}`
const teammateId = `linkMattermostTeammate|${uid}`
const channelId = `channel${uid}`
const otherChannelId = `otherChannel${uid}`
const serverBaseUrl = 'https://mattermost.example.com'
const pinnedServerClientId = `linkMattermostPinned${uid}`
const otherServerClientId = `linkMattermostOther${uid}`
const mixedRedirectClientId = `linkMattermostMixed${uid}`
let providerId: number

type Credential = {aud: string; client_id?: string}
const pinnedServerPlugin = {aud: 'action-oauth2', client_id: pinnedServerClientId}

const run = async (
  source: string,
  variables: Record<string, unknown>,
  credential: Credential = pinnedServerPlugin,
  userId = viewerId
) => {
  const dataLoader = getNewDataLoader('linkMattermostChannel.test')
  const authToken = new AuthToken({sub: userId, tms: [teamId, globalTeamId], ...credential})
  try {
    return await execute({
      schema,
      document: parse(source),
      variableValues: variables,
      contextValue: {authToken, dataLoader, socketId: generateUID()}
    })
  } finally {
    dataLoader.dispose()
  }
}

const link = (
  variables: {webhookToken?: string; channelName?: string; channelId?: string; teamId?: string},
  credential?: Credential,
  userId?: string
) =>
  run(
    `mutation Link($teamId: ID!, $channelId: ID!, $channelName: String, $webhookToken: String) {
      linkMattermostChannel(teamId: $teamId, channelId: $channelId, channelName: $channelName, webhookToken: $webhookToken) {
        teamMember {
          id
        }
      }
    }`,
    {teamId, channelId, ...variables},
    credential,
    userId
  )

const unlink = (userId = viewerId) =>
  run(
    `mutation Unlink($teamId: ID!, $channelId: ID!) {
      unlinkMattermostChannel(teamId: $teamId, channelId: $channelId) {
        teamMember {
          id
        }
      }
    }`,
    {teamId, channelId},
    pinnedServerPlugin,
    userId
  )

const errorCode = (result: Awaited<ReturnType<typeof run>>) => result.errors?.[0]?.extensions?.code

const readLinks = (linkTeamId = teamId) =>
  pg
    .selectFrom('NotificationChannel')
    .innerJoin('Integration', 'Integration.id', 'NotificationChannel.integrationId')
    .select([
      'NotificationChannel.userId',
      'NotificationChannel.channelId',
      'Integration.providerUserId',
      'Integration.accessToken',
      'Integration.meta'
    ])
    .where('NotificationChannel.teamId', '=', linkTeamId)
    .where('NotificationChannel.service', '=', 'mattermost')
    .orderBy('NotificationChannel.userId')
    .execute()

const removeLinks = async () => {
  await pg
    .deleteFrom('Integration')
    .where('userId', 'in', [viewerId, teammateId])
    .where('service', '=', 'mattermost')
    .execute()
}

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values(
      [viewerId, teammateId].map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: id
      }))
    )
    .execute()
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
    .insertInto('TeamMember')
    .values(
      [viewerId, teammateId].flatMap((userId) =>
        [teamId, globalTeamId].map((memberTeamId) => ({
          id: toTeamMemberId(memberTeamId, userId),
          userId,
          teamId: memberTeamId
        }))
      )
    )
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

afterEach(removeLinks)

afterAll(async () => {
  await pg.deleteFrom('IntegrationProvider').where('id', '=', providerId).execute()
  await pg
    .deleteFrom('OAuthAPIProvider')
    .where('clientId', 'in', [pinnedServerClientId, otherServerClientId, mixedRedirectClientId])
    .execute()
  await pg.deleteFrom('Team').where('id', 'in', [teamId, globalTeamId]).execute()
  await pg.deleteFrom('Organization').where('id', 'in', [orgId, globalOrgId]).execute()
  await pg.deleteFrom('User').where('id', 'in', [viewerId, teammateId]).execute()
  await pg.destroy()
})

test('a link is the linker’s login for the channel, which keeps its token until a new one is sent', async () => {
  const linked = await link({webhookToken: 'first-token', channelName: 'Town Square'})
  expect(linked.errors).toBeUndefined()
  expect(linked.data?.linkMattermostChannel).toEqual({
    teamMember: {id: toTeamMemberId(teamId, viewerId)}
  })
  expect(await readLinks()).toEqual([
    {
      userId: viewerId,
      channelId,
      providerUserId: channelId,
      accessToken: 'first-token',
      meta: {channelName: 'Town Square'}
    }
  ])

  await link({})
  expect(await readLinks()).toMatchObject([
    {accessToken: 'first-token', meta: {channelName: 'Town Square'}}
  ])

  await link({webhookToken: 'second-token'})
  expect(await readLinks()).toMatchObject([{accessToken: 'second-token'}])
})

test('a second channel replaces the linker’s Mattermost channel for the team', async () => {
  await link({webhookToken: 'first-token'})
  await link({webhookToken: 'other-token', channelId: otherChannelId})
  expect(await readLinks()).toMatchObject([
    {userId: viewerId, channelId: otherChannelId, accessToken: 'other-token'}
  ])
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
  expect(errorCode(await link({webhookToken: 'token'}, credential))).toBe('FORBIDDEN')
  expect(await readLinks()).toEqual([])
})

test('refuses a token longer than the column holds', async () => {
  expect(errorCode(await link({webhookToken: 'x'.repeat(256)}))).toBe('BAD_USER_INPUT')
})

test('unlinking stops everyone’s link to the channel and drops the logins no team posts with', async () => {
  await link({webhookToken: 'viewer-token'})
  await link({webhookToken: 'teammate-token'}, pinnedServerPlugin, teammateId)
  expect(await readLinks()).toHaveLength(2)

  const unlinked = await unlink(teammateId)
  expect(unlinked.errors).toBeUndefined()
  expect(await readLinks()).toEqual([])
  const logins = await pg
    .selectFrom('Integration')
    .select(['isActive', 'accessToken'])
    .where('userId', 'in', [viewerId, teammateId])
    .where('providerId', '=', providerId)
    .execute()
  expect(logins).toEqual([
    {isActive: false, accessToken: null},
    {isActive: false, accessToken: null}
  ])
  expect(errorCode(await unlink())).toBe('NOT_FOUND')
})

describe("the plugin's notification settings", () => {
  const setWay = (way: string, credential: Credential) =>
    run(
      `mutation SetWay($way: NotificationWayEnum!, $teamId: ID) {
        setNotificationWay(way: $way, event: meetingEnd, isOn: false, teamId: $teamId) {
          __typename
        }
      }`,
      {way, teamId},
      credential
    )

  afterEach(async () => {
    await pg.deleteFrom('NotificationPreference').where('userId', '=', viewerId).execute()
  })

  test('change what the viewer’s Mattermost posts for the team', async () => {
    const result = await setWay('mattermost', pinnedServerPlugin)
    expect(result.errors).toBeUndefined()
    const preference = await pg
      .selectFrom('NotificationPreference')
      .select(['teamId', 'event'])
      .where('userId', '=', viewerId)
      .execute()
    expect(preference).toEqual([{teamId, event: 'meetingEnd'}])
  })

  test.each([
    ['another way', 'slack', pinnedServerPlugin],
    ['another client', 'mattermost', {aud: 'action-oauth2', client_id: otherServerClientId}]
  ])('cannot change %s', async (_name, way, credential) => {
    expect(errorCode(await setWay(way, credential))).toBe('FORBIDDEN')
  })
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
    await pg.deleteFrom('IntegrationProvider').where('id', '=', globalProviderId).execute()
  })

  test('links a channel from a Parabol session as before', async () => {
    const linked = await link({teamId: globalTeamId}, {aud: 'action'})
    expect(linked.errors).toBeUndefined()
    expect(await readLinks(globalTeamId)).toMatchObject([{userId: viewerId, channelId}])
  })

  test('refuses a personal access token', async () => {
    expect(errorCode(await link({teamId: globalTeamId}, {aud: 'action-pat'}))).toBe('FORBIDDEN')
  })
})
