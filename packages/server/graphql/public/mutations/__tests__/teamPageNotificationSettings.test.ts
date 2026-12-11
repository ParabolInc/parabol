import type {GraphQLResolveInfo} from 'graphql'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import type {GQLContext} from '../../../graphql'
import TeamNotificationSettings from '../../types/TeamNotificationSettings'
import loadSlackNotifications from '../helpers/loadSlackNotifications'
import setWebhookNotificationEvent from '../helpers/setWebhookNotificationEvent'
import setSlackNotification from '../setSlackNotification'
import toggleSummaryEmail from '../toggleSummaryEmail'

/* The team's Integrations page and the profile's email switch still work, now on the new notification store */
const pg = getKysely()
const uid = generateUID()
const orgId = `teamPageOrg|${uid}`
const teamId = `teamPageTeam|${uid}`
const userId = `teamPageUser|${uid}`
const teammateId = `teamPageTeammate|${uid}`
const slackUserId = `U-${uid}`
const info = {} as GraphQLResolveInfo
let webhookProviderId: number

const makeContext = () =>
  ({
    authToken: {sub: userId, tms: [teamId]},
    dataLoader: getNewDataLoader('teamPageNotificationSettings.test')
  }) as unknown as GQLContext

const readSlackChannelByEvent = async () => {
  const {dataLoader} = makeContext()
  const slackNotifications = await loadSlackNotifications(dataLoader, {userId, teamId, slackUserId})
  dataLoader.dispose()
  return Object.fromEntries(slackNotifications.map(({event, channelId}) => [event, channelId]))
}

const readWebhookEvents = async () => {
  const context = makeContext()
  const resolveEvents = TeamNotificationSettings.events
  if (typeof resolveEvents !== 'function') throw new Error('events must have a resolver')
  const events = await resolveEvents(
    {id: 1, providerId: webhookProviderId, teamId, channelId: null, events: []},
    {},
    context,
    info
  )
  context.dataLoader.dispose()
  return events
}

const setSlack = async (events: string[], slackChannelId: string | null) => {
  if (typeof setSlackNotification !== 'function') throw new Error('resolver must be a function')
  const context = makeContext()
  await setSlackNotification(
    {},
    {
      teamId,
      slackChannelId,
      slackNotificationEvents: events as Parameters<
        typeof setSlackNotification
      >[1]['slackNotificationEvents']
    },
    context,
    info
  )
  context.dataLoader.dispose()
}

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values(
      [userId, teammateId].map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: 'Team Page Tester'
      }))
    )
    .execute()
  await pg.insertInto('Organization').values({id: orgId, name: 'Team Page Org'}).execute()
  await pg.insertInto('Team').values({id: teamId, name: 'Team Page Team', orgId}).execute()
  await pg
    .insertInto('SlackAuth')
    .values({
      id: generateUID(),
      userId,
      teamId,
      botUserId: 'bot',
      botAccessToken: 'xoxb-token',
      defaultTeamChannelId: 'C-team',
      slackTeamId: 'W1',
      slackTeamName: 'Workspace',
      slackUserId,
      slackUserName: 'tester'
    })
    .execute()
  const provider = await pg
    .insertInto('IntegrationProvider')
    .values({
      service: 'mattermost',
      authStrategy: 'webhook',
      scope: 'team',
      teamId,
      webhookUrl: 'https://chat.example.com/hooks/abc'
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  webhookProviderId = provider.id
  await pg
    .insertInto('NotificationChannel')
    .values([
      {userId, teamId, service: 'slack', connectionId: 'W1', channelId: 'C-team'},
      ...[userId, teammateId].map((webhookUserId) => ({
        userId: webhookUserId,
        teamId,
        service: 'mattermost' as const,
        connectionId: String(webhookProviderId)
      }))
    ])
    .execute()
})

afterAll(async () => {
  await pg.deleteFrom('Team').where('id', '=', teamId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', 'in', [userId, teammateId]).execute()
  await pg.destroy()
})

test('Slack events start on, in the team’s channel or sent to the member directly', async () => {
  expect(await readSlackChannelByEvent()).toEqual({
    meetingStart: 'C-team',
    meetingEnd: 'C-team',
    MEETING_STAGE_TIME_LIMIT_START: 'C-team',
    STANDUP_RESPONSE_SUBMITTED: 'C-team',
    MEETING_STAGE_TIME_LIMIT_END: slackUserId,
    TEAM_HEALTH_RESPONSE_DUE: slackUserId
  })
})

test('a Slack event is turned off and on again for the team, and the timer alert can go to a channel', async () => {
  await setSlack(['meetingStart', 'TEAM_HEALTH_RESPONSE_DUE'], null)
  expect(await readSlackChannelByEvent()).toMatchObject({
    meetingStart: null,
    meetingEnd: 'C-team',
    TEAM_HEALTH_RESPONSE_DUE: null
  })

  await setSlack(['meetingStart', 'TEAM_HEALTH_RESPONSE_DUE'], 'C-team')
  await setSlack(['MEETING_STAGE_TIME_LIMIT_END'], 'C-alerts')
  expect(await readSlackChannelByEvent()).toMatchObject({
    meetingStart: 'C-team',
    TEAM_HEALTH_RESPONSE_DUE: slackUserId,
    MEETING_STAGE_TIME_LIMIT_END: 'C-alerts'
  })
  const storedPreferences = await pg
    .selectFrom('NotificationPreference')
    .select('id')
    .where('userId', '=', userId)
    .execute()
  expect(storedPreferences).toEqual([])
})

test('a webhook’s event is turned off for everyone who turned the webhook on, so it stops posting', async () => {
  expect(await readWebhookEvents()).toContain('meetingEnd')

  const context = makeContext()
  await setWebhookNotificationEvent(
    context.dataLoader,
    {providerId: webhookProviderId, teamId},
    'meetingEnd',
    false
  )
  context.dataLoader.dispose()

  const webhookEvents = await readWebhookEvents()
  expect(webhookEvents).not.toContain('meetingEnd')
  expect(webhookEvents).toContain('meetingStart')
})

test('the summary email switch turns the email off and on for every team', async () => {
  if (typeof toggleSummaryEmail !== 'function') throw new Error('resolver must be a function')
  const readsSummaryEmail = async () => {
    const {dataLoader} = makeContext()
    const ways = await dataLoader
      .get('notificationWays')
      .load({userId, teamId, event: 'meetingEnd'})
    dataLoader.dispose()
    return ways.includes('email')
  }
  expect(await readsSummaryEmail()).toBe(true)

  await toggleSummaryEmail({}, {}, makeContext(), info)
  expect(await readsSummaryEmail()).toBe(false)

  await toggleSummaryEmail({}, {}, makeContext(), info)
  expect(await readsSummaryEmail()).toBe(true)
})
