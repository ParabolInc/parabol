import type {GraphQLResolveInfo} from 'graphql'
import IntegrationProviderId from 'parabol-client/shared/gqlIds/IntegrationProviderId'
import AuthToken from '../../../../database/types/AuthToken'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import upsertIntegrationProvider from '../../../../postgres/queries/upsertIntegrationProvider'
import type {GQLContext} from '../../../graphql'
import addIntegration from '../addIntegration'

/* A chat tool connects through the same mutation as every other integration. What is its own is where the team it was connected from starts posting */
const mockAuthorize = jest.fn()
const mockJoinSlackChannel = jest.fn()
jest.mock('../../../../integrations/platform/createOAuth2Manager', () => ({
  __esModule: true,
  default: () => ({authorize: mockAuthorize})
}))
jest.mock('../../../../integrations/slack/joinSlackChannel', () => ({
  __esModule: true,
  default: (...args: unknown[]) => mockJoinSlackChannel(...args)
}))
jest.mock('../../../../integrations/invalidateRepoIntegrationsCache', () => ({
  __esModule: true,
  default: jest.fn()
}))
jest.mock('../../../../utils/publish', () => ({__esModule: true, default: jest.fn()}))

const pg = getKysely()
const uid = generateUID()
const orgId = `chatConnectOrg|${uid}`
const firstTeamId = `chatConnectTeam1|${uid}`
const secondTeamId = `chatConnectTeam2|${uid}`
const userId = `chatConnectUser|${uid}`
const workspaceId = `T${uid}`
const info = {} as GraphQLResolveInfo
let slackProviderId: number

const resolve = addIntegration
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

const signInToSlack = (slackTeamId: string, accessToken: string) =>
  mockAuthorize.mockResolvedValue({
    accessToken,
    refreshToken: undefined,
    scopes: 'chat:write',
    providerUserId: slackTeamId,
    accountName: 'viewer',
    meta: {slackTeamName: 'Workspace', slackUserId: 'UVIEWER', botUserId: 'UBOT'},
    pickedChannelId: 'C0HANDSHAKE'
  })

const connect = async (providerId: number, teamId: string | null) => {
  const dataLoader = getNewDataLoader('addIntegration.chatTools.test')
  const authToken = new AuthToken({sub: userId, tms: [firstTeamId, secondTeamId]})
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
    .select(['id', 'service', 'providerUserId', 'accessToken', 'isDefault', 'isActive'])
    .where('userId', '=', userId)
    .orderBy('id')
    .execute()

const readChannels = () =>
  pg
    .selectFrom('NotificationChannel')
    .select(['teamId', 'service', 'integrationId', 'channelId', 'directChannelId'])
    .where('userId', '=', userId)
    .orderBy('teamId')
    .execute()

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values({
      id: userId,
      email: `${userId}@example.com`,
      picture: 'https://example.com/pic.png',
      preferredName: 'Chat Connect Tester'
    })
    .execute()
  await pg.insertInto('Organization').values({id: orgId, name: 'Chat Connect Org'}).execute()
  await pg.insertInto('OrganizationUser').values({id: generateUID(), orgId, userId}).execute()
  await pg
    .insertInto('Team')
    .values([firstTeamId, secondTeamId].map((id) => ({id, name: id, orgId})))
    .execute()
  slackProviderId = await upsertIntegrationProvider({
    service: 'slack',
    authStrategy: 'oauth2',
    scope: 'org',
    orgId,
    clientId: 'client',
    clientSecret: 'secret',
    serverBaseUrl: 'https://slack.com'
  })
})

beforeEach(() => {
  mockJoinSlackChannel.mockResolvedValue({ok: true, channelId: 'C0PICKED'})
})

afterEach(async () => {
  await pg.deleteFrom('NotificationChannel').where('userId', '=', userId).execute()
  await pg.deleteFrom('Integration').where('userId', '=', userId).execute()
})

afterAll(async () => {
  await pg.deleteFrom('Team').where('orgId', '=', orgId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', '=', userId).execute()
  await pg.destroy()
})

test('connecting a Slack workspace from a team saves a login that is never a default, and the team posts to the picked channel', async () => {
  signInToSlack(workspaceId, 'xoxb-token')

  await connect(slackProviderId, firstTeamId)

  const logins = await readLogins()
  expect(logins).toMatchObject([
    {
      service: 'slack',
      providerUserId: workspaceId,
      accessToken: 'xoxb-token',
      isDefault: false,
      isActive: true
    }
  ])
  expect(mockJoinSlackChannel).toHaveBeenCalledWith(expect.anything(), 'C0HANDSHAKE')
  expect(await readChannels()).toEqual([
    {
      teamId: firstTeamId,
      service: 'slack',
      integrationId: logins[0]!.id,
      channelId: 'C0PICKED',
      directChannelId: null
    }
  ])
})

test('a channel the bot cannot join becomes a message to the person who connected', async () => {
  signInToSlack(workspaceId, 'xoxb-token')
  mockJoinSlackChannel.mockResolvedValue({ok: false, error: 'Unable to join slack channel'})

  await connect(slackProviderId, firstTeamId)

  expect(await readChannels()).toMatchObject([{teamId: firstTeamId, channelId: 'UVIEWER'}])
})

test('the same workspace connected from a second team stays one login, renews its token, and gives that team its channel', async () => {
  signInToSlack(workspaceId, 'xoxb-old')
  await connect(slackProviderId, firstTeamId)
  signInToSlack(workspaceId, 'xoxb-new')
  mockJoinSlackChannel.mockResolvedValue({ok: true, channelId: 'C0SECOND'})

  await connect(slackProviderId, secondTeamId)

  const logins = await readLogins()
  expect(logins).toMatchObject([{providerUserId: workspaceId, accessToken: 'xoxb-new'}])
  expect(await readChannels()).toMatchObject(
    [
      {teamId: firstTeamId, integrationId: logins[0]!.id, channelId: 'C0PICKED'},
      {teamId: secondTeamId, integrationId: logins[0]!.id, channelId: 'C0SECOND'}
    ].sort((channelA, channelB) => channelA.teamId.localeCompare(channelB.teamId))
  )
})

test('signing in again from the viewer’s own settings renews the workspace and moves no channel', async () => {
  signInToSlack(workspaceId, 'xoxb-old')
  await connect(slackProviderId, firstTeamId)
  signInToSlack(workspaceId, 'xoxb-new')
  mockJoinSlackChannel.mockClear()

  await connect(slackProviderId, null)

  expect(await readLogins()).toMatchObject([{providerUserId: workspaceId, accessToken: 'xoxb-new'}])
  expect(mockJoinSlackChannel).not.toHaveBeenCalled()
  expect(await readChannels()).toMatchObject([{teamId: firstTeamId, channelId: 'C0PICKED'}])
})

test('a second workspace is a login of its own', async () => {
  signInToSlack(workspaceId, 'xoxb-first')
  await connect(slackProviderId, firstTeamId)
  const otherWorkspaceId = `T${generateUID()}`
  signInToSlack(otherWorkspaceId, 'xoxb-second')

  await connect(slackProviderId, null)

  expect(await readLogins()).toMatchObject([
    {providerUserId: workspaceId, accessToken: 'xoxb-first', isDefault: false},
    {providerUserId: otherWorkspaceId, accessToken: 'xoxb-second', isDefault: false}
  ])
})

test.each(['mattermost', 'msTeams'] as const)(
  'a %s webhook turned on for a team posts for it, with no channel to choose',
  async (service) => {
    const webhookProviderId = await upsertIntegrationProvider({
      service,
      authStrategy: 'webhook',
      scope: 'team',
      teamId: firstTeamId,
      webhookUrl: 'https://chat.example.com/hooks/abc'
    })

    await connect(webhookProviderId, firstTeamId)

    const logins = await readLogins()
    expect(logins).toMatchObject([{service, accessToken: null, isDefault: false, isActive: true}])
    expect(await readChannels()).toEqual([
      {
        teamId: firstTeamId,
        service,
        integrationId: logins[0]!.id,
        channelId: null,
        directChannelId: null
      }
    ])
  }
)
