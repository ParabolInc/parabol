import type {GraphQLResolveInfo} from 'graphql'
import AuthToken from '../../../../database/types/AuthToken'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import type {GQLContext} from '../../../graphql'
import addSlackAuth from '../addSlackAuth'

const mockInit = jest.fn()
jest.mock('../../../../utils/SlackServerManager', () => ({
  __esModule: true,
  default: {init: (code: string) => mockInit(code)}
}))
jest.mock('../../../mutations/helpers/joinSlackChannel', () => ({
  __esModule: true,
  default: async () => ({ok: true, channelId: 'C0PICKED'})
}))

const pg = getKysely()
const orgId = `slackOrg|${generateUID()}`
const userId = `slackUser|${generateUID()}`
const [firstTeamId, secondTeamId, otherWorkspaceTeamId] = [1, 2, 3].map(
  (teamNumber) => `slackTeam${teamNumber}|${generateUID()}`
) as [string, string, string]
const workspaceId = `T${generateUID()}`
const otherWorkspaceId = `T${generateUID()}`
const info = {} as GraphQLResolveInfo

const resolve = addSlackAuth
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

const signInToSlack = (slackTeamId: string, botAccessToken: string) =>
  mockInit.mockResolvedValue({
    response: {
      access_token: botAccessToken,
      bot_user_id: 'UBOTNEW',
      team: {id: slackTeamId, name: 'Renamed Workspace'},
      authed_user: {id: 'UVIEWER'},
      incoming_webhook: {channel_id: 'C0HANDSHAKE'}
    },
    getUserInfo: async () => ({ok: true, user: {profile: {display_name: 'renamed'}}})
  })

const connect = async (teamId: string | null) => {
  const dataLoader = getNewDataLoader('addSlackAuth.test')
  const authToken = new AuthToken({
    sub: userId,
    tms: [firstTeamId, secondTeamId, otherWorkspaceTeamId]
  })
  const context = {authToken, dataLoader, socketId: 'socket1'} as GQLContext
  try {
    return await resolve({}, {code: 'code', teamId}, context, info)
  } finally {
    dataLoader.dispose()
  }
}

const readSlackAuths = () =>
  pg
    .selectFrom('SlackAuth')
    .select(['teamId', 'slackTeamId', 'slackTeamName', 'slackUserName', 'botAccessToken'])
    .where('userId', '=', userId)
    .orderBy('teamId')
    .execute()

const readChannels = () =>
  pg
    .selectFrom('NotificationChannel')
    .select(['teamId', 'connectionId', 'channelId'])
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
      preferredName: 'Slack Tester'
    })
    .execute()
  await pg.insertInto('Organization').values({id: orgId, name: 'Slack Org'}).execute()
  await pg
    .insertInto('Team')
    .values([firstTeamId, secondTeamId, otherWorkspaceTeamId].map((id) => ({id, name: id, orgId})))
    .execute()
})

beforeEach(async () => {
  const slackAuth = (teamId: string, slackTeamId: string, botAccessToken: string) => ({
    id: generateUID(),
    teamId,
    userId,
    botUserId: 'UBOT',
    botAccessToken,
    defaultTeamChannelId: 'C0GENERAL',
    slackTeamId,
    slackTeamName: 'Workspace',
    slackUserId: 'UVIEWER',
    slackUserName: 'viewer'
  })
  await pg
    .insertInto('SlackAuth')
    .values([
      slackAuth(firstTeamId, workspaceId, 'xoxb-old'),
      slackAuth(secondTeamId, workspaceId, 'xoxb-old'),
      slackAuth(otherWorkspaceTeamId, otherWorkspaceId, 'xoxb-other')
    ])
    .execute()
  await pg
    .insertInto('NotificationChannel')
    .values({
      userId,
      teamId: firstTeamId,
      service: 'slack',
      connectionId: workspaceId,
      channelId: 'C0CHOSEN'
    })
    .execute()
})

afterEach(async () => {
  await pg.deleteFrom('NotificationChannel').where('userId', '=', userId).execute()
  await pg.deleteFrom('SlackAuth').where('userId', '=', userId).execute()
})

afterAll(async () => {
  await pg
    .deleteFrom('Team')
    .where('id', 'in', [firstTeamId, secondTeamId, otherWorkspaceTeamId])
    .execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', '=', userId).execute()
  await pg.destroy()
})

test('renewing a workspace gives each of its rows the new token and moves no channel', async () => {
  signInToSlack(workspaceId, 'xoxb-new')

  await connect(null)

  const renamed = {slackTeamName: 'Renamed Workspace', slackUserName: 'renamed'}
  expect(await readSlackAuths()).toEqual([
    {teamId: firstTeamId, slackTeamId: workspaceId, botAccessToken: 'xoxb-new', ...renamed},
    {teamId: secondTeamId, slackTeamId: workspaceId, botAccessToken: 'xoxb-new', ...renamed},
    {
      teamId: otherWorkspaceTeamId,
      slackTeamId: otherWorkspaceId,
      slackTeamName: 'Workspace',
      slackUserName: 'viewer',
      botAccessToken: 'xoxb-other'
    }
  ])
  expect(await readChannels()).toEqual([
    {teamId: firstTeamId, connectionId: workspaceId, channelId: 'C0CHOSEN'}
  ])
})

test('renewing a workspace the viewer never connected is refused and changes nothing', async () => {
  signInToSlack(`T${generateUID()}`, 'xoxb-stranger')
  const slackAuthsBefore = await readSlackAuths()

  await expect(connect(null)).rejects.toMatchObject({
    message: expect.stringContaining('is not one of your Slack workspaces'),
    extensions: {code: 'BAD_USER_INPUT'}
  })
  expect(await readSlackAuths()).toEqual(slackAuthsBefore)
})

test('connecting a workspace for a team points that team at the picked channel and renews its other rows', async () => {
  signInToSlack(workspaceId, 'xoxb-new')

  await connect(secondTeamId)

  const tokensByTeamId = Object.fromEntries(
    (await readSlackAuths()).map(({teamId, botAccessToken}) => [teamId, botAccessToken])
  )
  expect(tokensByTeamId).toEqual({
    [firstTeamId]: 'xoxb-new',
    [secondTeamId]: 'xoxb-new',
    [otherWorkspaceTeamId]: 'xoxb-other'
  })
  expect(await readChannels()).toEqual([
    {teamId: firstTeamId, connectionId: workspaceId, channelId: 'C0CHOSEN'},
    {teamId: secondTeamId, connectionId: workspaceId, channelId: 'C0PICKED'}
  ])
})
