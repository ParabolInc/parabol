import generateUID from '../../../generateUID'
import saveSlackLogin, {saveSlackProvider} from '../../../notifications/__tests__/saveSlackLogin'
import getKysely from '../../../postgres/getKysely'
import type {Team, TeamMemberIntegrationAuth, User} from '../../../postgres/types'
import type {AnyMeeting} from '../../../postgres/types/Meeting'
import SlackServerManager from '../../../utils/SlackServerManager'
import {SlackSingleChannelNotifier} from '../SlackNotifier'

jest.mock('../../../utils/SlackServerManager')
jest.mock('parabol-client/utils/meetings/lookups', () => ({phaseLabelLookup: {}}))

jest.mocked(SlackServerManager).mockImplementation(
  () =>
    ({
      postMessage: async () => ({ok: false, error: 'channel_not_found'})
    }) as unknown as SlackServerManager
)

const pg = getKysely()
const uid = generateUID()
const orgId = `lostChannelOrg|${uid}`
const otherOrgId = `lostChannelOtherOrg|${uid}`
const teamId = `lostChannelTeam|${uid}`
const otherOrgTeamId = `lostChannelOtherTeam|${uid}`
const userId = `lostChannelUser|${uid}`
const teammateId = `lostChannelTeammate|${uid}`
const lostChannelId = `C-lost-${uid}`
let slackLoginId: number

const readChannels = () =>
  pg
    .selectFrom('NotificationChannel')
    .select(['userId', 'teamId', 'orgId', 'channelId', 'directChannelId'])
    .where('userId', 'in', [userId, teammateId])
    .orderBy('id')
    .execute()

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values(
      [userId, teammateId].map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: 'Lost Channel Tester'
      }))
    )
    .execute()
  await pg
    .insertInto('Organization')
    .values([orgId, otherOrgId].map((id) => ({id, name: 'Lost Channel Org'})))
    .execute()
  await pg
    .insertInto('Team')
    .values([
      {id: teamId, name: 'Lost Channel Team', orgId},
      {id: otherOrgTeamId, name: 'Other Org Team', orgId: otherOrgId}
    ])
    .execute()
  const slackProviderId = await saveSlackProvider(orgId)
  slackLoginId = await saveSlackLogin(userId, slackProviderId)
  const slackChannel = {service: 'slack', integrationId: slackLoginId} as const
  await pg
    .insertInto('NotificationChannel')
    .values([
      {...slackChannel, userId, teamId, channelId: lostChannelId},
      {
        service: 'slack',
        integrationId: await saveSlackLogin(teammateId, slackProviderId),
        userId: teammateId,
        teamId,
        channelId: 'C-kept',
        directChannelId: lostChannelId
      },
      {...slackChannel, userId, orgId, channelId: lostChannelId},
      {...slackChannel, userId, teamId: otherOrgTeamId, channelId: lostChannelId}
    ])
    .execute()
})

afterAll(async () => {
  await pg.deleteFrom('Team').where('id', 'in', [teamId, otherOrgTeamId]).execute()
  await pg.deleteFrom('Organization').where('id', 'in', [orgId, otherOrgId]).execute()
  await pg.deleteFrom('User').where('id', 'in', [userId, teammateId]).execute()
  await pg.destroy()
})

test('a channel Slack no longer has stops being the team’s, its organization’s default and a member’s alert channel', async () => {
  const lostChannel = {
    channelId: lostChannelId,
    auth: {id: slackLoginId, accessToken: 'xoxb-token', userId, teamId} as TeamMemberIntegrationAuth
  }
  const team = {id: teamId, name: 'Lost Channel Team'} as Team
  const meeting = {id: 'meeting1', name: 'Retro 1', meetingType: 'retrospective'} as AnyMeeting

  const res = await SlackSingleChannelNotifier(lostChannel).startMeeting(meeting, team, {
    id: userId
  } as User)

  expect(res).toEqual({error: new Error('channel_not_found')})
  expect(await readChannels()).toEqual([
    {userId, teamId, orgId: null, channelId: null, directChannelId: null},
    {userId: teammateId, teamId, orgId: null, channelId: 'C-kept', directChannelId: null},
    {userId, teamId: null, orgId, channelId: null, directChannelId: null},
    {userId, teamId: otherOrgTeamId, orgId: null, channelId: lostChannelId, directChannelId: null}
  ])
})
