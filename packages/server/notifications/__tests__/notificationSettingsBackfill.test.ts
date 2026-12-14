import {sql} from 'kysely'
import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import generateUID from '../../generateUID'
import {SlackServerIntegration} from '../../integrations/slack/SlackServerIntegration'
import getKysely from '../../postgres/getKysely'
import {backfillNotificationSettings} from '../../postgres/migrations/2026-12-11T03:00:00.000Z_addNotificationSettings'
import {
  backfillSlackLogins,
  backfillWebhookLogins
} from '../../postgres/migrations/2026-12-14T20:00:01.000Z_moveSlackToIntegrations'
import loadNotifyTargets from '../loadNotifyTargets'

/*
  Proves that moving notification settings to NotificationPreference and NotificationChannel, and each Slack
  workspace to a login, changes nothing anyone receives. It saves settings the way they were kept before,
  works out what the old rules delivered, runs both migrations' backfills and compares what the new loader delivers
*/
const pg = getKysely()
const uid = generateUID()
const orgId = `notifOrg|${uid}`
const teamIds = {
  sharedChannel: `notifTeam1|${uid}`,
  differs: `notifTeam2|${uid}`,
  usual: `notifTeam3|${uid}`,
  twoChannels: `notifTeam4|${uid}`,
  slackAndWebhook: `notifTeam5|${uid}`,
  msTeams: `notifTeam6|${uid}`,
  disconnected: `notifTeam7|${uid}`,
  noSettings: `notifTeam8|${uid}`
}
const userIds = {
  allOn: `notifAllOn|${uid}`,
  sameChannel: `notifSameChannel|${uid}`,
  otherChannel: `notifOtherChannel|${uid}`,
  mixed: `notifMixed|${uid}`,
  ownDm: `notifOwnDm|${uid}`,
  twoChannels: `notifTwoChannels|${uid}`,
  slackAndWebhook: `notifSlackAndWebhook|${uid}`,
  msTeamsFirst: `notifMsTeamsFirst|${uid}`,
  msTeamsSecond: `notifMsTeamsSecond|${uid}`,
  noSummaryEmail: `notifNoSummary|${uid}`,
  noPageEmail: `notifNoPageEmail|${uid}`,
  disconnected: `notifDisconnected|${uid}`,
  webhookWithoutSettings: `notifNoSettings|${uid}`
}
const everyUserId = Object.values(userIds)
const everyTeamId = Object.values(teamIds)

const SLACK_TEAM_EVENTS = [
  'meetingStart',
  'meetingEnd',
  'MEETING_STAGE_TIME_LIMIT_START',
  'STANDUP_RESPONSE_SUBMITTED'
] as const
const CHAT_EVENTS = [
  ...SLACK_TEAM_EVENTS,
  'MEETING_STAGE_TIME_LIMIT_END',
  'TEAM_HEALTH_RESPONSE_DUE'
] as const
type ChatEvent = (typeof CHAT_EVENTS)[number]
// neither webhook has ever posted a standup response, so whether one is "on" for it delivers nothing either way
const WEBHOOK_SENT_EVENTS = CHAT_EVENTS.filter((event) => event !== 'STANDUP_RESPONSE_SUBMITTED')

const slackUserIdOf = (userId: string) => `U-${userId}`
const providerIds = {slack: 0, mattermost: 0, msTeams: 0, mattermostWithoutSettings: 0}
const {getDirectChannelId: getSlackDirectChannelId} = new SlackServerIntegration().capabilities
  .notify

const connectSlack = async (
  userId: string,
  teamId: string,
  channelByEvent: Partial<Record<ChatEvent | 'TOPIC_SHARED', string | null>>,
  isActive = true
) => {
  await pg
    .insertInto('SlackAuth')
    .values({
      id: generateUID(),
      userId,
      teamId,
      isActive,
      botUserId: 'bot',
      botAccessToken: 'xoxb-token',
      defaultTeamChannelId: `C-default-${teamId}`,
      slackTeamId: 'W-workspace',
      slackTeamName: 'Workspace',
      slackUserId: slackUserIdOf(userId),
      slackUserName: userId
    })
    .execute()
  const slackNotifications = Object.entries(channelByEvent).map(([event, channelId]) => ({
    id: generateUID(),
    userId,
    teamId,
    event: event as ChatEvent | 'TOPIC_SHARED',
    channelId
  }))
  if (slackNotifications.length === 0) return
  await pg.insertInto('SlackNotification').values(slackNotifications).execute()
}

const everyTeamEventTo = (channelId: string | null) =>
  Object.fromEntries(SLACK_TEAM_EVENTS.map((event) => [event, channelId])) as Record<
    (typeof SLACK_TEAM_EVENTS)[number],
    string | null
  >

const turnOnWebhook = async (
  userId: string,
  teamId: string,
  service: 'mattermost' | 'msTeams',
  providerId: number
) => {
  const {id: integrationId} = await pg
    .insertInto('Integration')
    .values({userId, providerId, service})
    .returning('id')
    .executeTakeFirstOrThrow()
  await pg
    .insertInto('IntegrationAssignment')
    .values({integrationId, userId, service, teamId})
    .execute()
}

const saveWebhookProvider = async (teamId: string, service: 'mattermost' | 'msTeams') => {
  const provider = await pg
    .insertInto('IntegrationProvider')
    .values({
      service,
      authStrategy: 'webhook',
      scope: 'team',
      teamId,
      webhookUrl: 'https://chat.example.com/hooks/abc'
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  return provider.id
}

/* The rules as they were before the move, reading the tables they read */
const oldSlackPostChannelIds = async (teamId: string, event: ChatEvent) => {
  const channelEvent = event === 'TEAM_HEALTH_RESPONSE_DUE' ? 'meetingStart' : event
  const rows = await pg
    .selectFrom('SlackNotification')
    .innerJoin('SlackAuth', (join) =>
      join
        .onRef('SlackAuth.userId', '=', 'SlackNotification.userId')
        .onRef('SlackAuth.teamId', '=', 'SlackNotification.teamId')
    )
    .select('SlackNotification.channelId')
    .where('SlackNotification.teamId', '=', teamId)
    .where('SlackNotification.event', '=', channelEvent)
    .where('SlackNotification.channelId', 'is not', null)
    .where('SlackAuth.isActive', '=', true)
    .execute()
  return [...new Set(rows.map(({channelId}) => channelId))].sort()
}

const oldIsTeamHealthDmOn = async (userId: string, teamId: string) => {
  const row = await pg
    .selectFrom('SlackNotification')
    .select('channelId')
    .where('userId', '=', userId)
    .where('teamId', '=', teamId)
    .where('event', '=', 'TEAM_HEALTH_RESPONSE_DUE')
    .executeTakeFirst()
  return !(row && !row.channelId)
}

const oldWebhookProviderIds = async (
  teamId: string,
  service: 'mattermost' | 'msTeams',
  event: ChatEvent
) => {
  const rows = await pg
    .selectFrom('IntegrationAssignment')
    .innerJoin('Integration', 'Integration.id', 'IntegrationAssignment.integrationId')
    .innerJoin('TeamNotificationSettings', (join) =>
      join
        .onRef('TeamNotificationSettings.providerId', '=', 'Integration.providerId')
        .onRef('TeamNotificationSettings.teamId', '=', 'IntegrationAssignment.teamId')
        .on('TeamNotificationSettings.channelId', 'is', null)
    )
    .select('Integration.providerId')
    .where('IntegrationAssignment.teamId', '=', teamId)
    .where('Integration.service', '=', service)
    .where('Integration.isActive', '=', true)
    .where(
      sql<boolean>`${event}::"SlackNotificationEventEnum" = ANY("TeamNotificationSettings"."events")`
    )
    .execute()
  return [...new Set(rows.map(({providerId}) => providerId))].sort()
}

const oldSummaryEmailUserIds = async (teamId: string) => {
  const rows = await pg
    .selectFrom('TeamMember')
    .innerJoin('User', 'User.id', 'TeamMember.userId')
    .select('User.id')
    .where('TeamMember.teamId', '=', teamId)
    .where('TeamMember.isNotRemoved', '=', true)
    .where('User.sendSummaryEmail', '=', true)
    .execute()
  return rows.map(({id}) => id).sort()
}

const oldIsPageInvitationEmailOn = async (userId: string) => {
  const user = await pg
    .selectFrom('User')
    .select('sendPageInvitationEmail')
    .where('id', '=', userId)
    .executeTakeFirstOrThrow()
  return user.sendPageInvitationEmail
}

type Deliveries = Awaited<ReturnType<typeof readOldDeliveries>>

const readOldDeliveries = async () => {
  const deliveries: Record<string, unknown> = {}
  for (const teamId of everyTeamId) {
    for (const event of CHAT_EVENTS) {
      deliveries[`slack ${teamId} ${event}`] = await oldSlackPostChannelIds(teamId, event)
    }
    for (const event of WEBHOOK_SENT_EVENTS) {
      for (const service of ['mattermost', 'msTeams'] as const) {
        deliveries[`${service} ${teamId} ${event}`] = await oldWebhookProviderIds(
          teamId,
          service,
          event
        )
      }
    }
    deliveries[`summary email ${teamId}`] = await oldSummaryEmailUserIds(teamId)
    for (const userId of everyUserId) {
      deliveries[`team health dm ${teamId} ${userId}`] = await oldIsTeamHealthDmOn(userId, teamId)
    }
  }
  for (const userId of everyUserId) {
    deliveries[`page email ${userId}`] = await oldIsPageInvitationEmailOn(userId)
  }
  return deliveries
}

const readNewDeliveries = async () => {
  const dataLoader = getNewDataLoader('notificationSettingsBackfill.test')
  const deliveries: Deliveries = {}
  const isWayOn = async (
    userId: string,
    teamId: string | null,
    event: ChatEvent | 'PAGE_SHARED',
    way: 'slack' | 'email'
  ) => (await dataLoader.get('notificationWays').load({userId, teamId, event})).includes(way)
  for (const teamId of everyTeamId) {
    for (const event of CHAT_EVENTS) {
      const slackTargets = await loadNotifyTargets(
        {dataLoader, teamId, event},
        'slack',
        getSlackDirectChannelId
      )
      deliveries[`slack ${teamId} ${event}`] = slackTargets.map(({channelId}) => channelId).sort()
    }
    for (const event of WEBHOOK_SENT_EVENTS) {
      for (const service of ['mattermost', 'msTeams'] as const) {
        const webhookTargets = await loadNotifyTargets({dataLoader, teamId, event}, service)
        deliveries[`${service} ${teamId} ${event}`] = webhookTargets
          .map(({provider}) => provider.id)
          .sort()
      }
    }
    const teamMembers = await pg
      .selectFrom('TeamMember')
      .select('userId')
      .where('teamId', '=', teamId)
      .where('isNotRemoved', '=', true)
      .execute()
    const summaryEmailUserIds: string[] = []
    for (const {userId} of teamMembers) {
      if (await isWayOn(userId, teamId, 'meetingEnd', 'email')) summaryEmailUserIds.push(userId)
    }
    deliveries[`summary email ${teamId}`] = summaryEmailUserIds.sort()
    for (const userId of everyUserId) {
      deliveries[`team health dm ${teamId} ${userId}`] = await isWayOn(
        userId,
        teamId,
        'TEAM_HEALTH_RESPONSE_DUE',
        'slack'
      )
    }
  }
  for (const userId of everyUserId) {
    deliveries[`page email ${userId}`] = await isWayOn(userId, null, 'PAGE_SHARED', 'email')
  }
  dataLoader.dispose()
  return deliveries
}

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values(
      everyUserId.map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: id,
        sendSummaryEmail: id !== userIds.noSummaryEmail,
        sendPageInvitationEmail: id !== userIds.noPageEmail
      }))
    )
    .execute()
  await pg.insertInto('Organization').values({id: orgId, name: 'Notification Org'}).execute()
  await pg
    .insertInto('Team')
    .values(everyTeamId.map((id) => ({id, name: id, orgId})))
    .execute()
  const joinTeam = (userId: string, teamId: string) => ({
    id: `${userId}::${teamId}`,
    userId,
    teamId
  })
  await pg
    .insertInto('TeamMember')
    .values([
      joinTeam(userIds.allOn, teamIds.sharedChannel),
      joinTeam(userIds.sameChannel, teamIds.sharedChannel),
      joinTeam(userIds.otherChannel, teamIds.sharedChannel),
      joinTeam(userIds.noSummaryEmail, teamIds.sharedChannel),
      joinTeam(userIds.noPageEmail, teamIds.sharedChannel),
      joinTeam(userIds.mixed, teamIds.sharedChannel),
      joinTeam(userIds.mixed, teamIds.differs),
      joinTeam(userIds.mixed, teamIds.usual),
      joinTeam(userIds.ownDm, teamIds.differs),
      joinTeam(userIds.twoChannels, teamIds.twoChannels),
      joinTeam(userIds.slackAndWebhook, teamIds.slackAndWebhook),
      joinTeam(userIds.msTeamsFirst, teamIds.msTeams),
      joinTeam(userIds.msTeamsSecond, teamIds.msTeams),
      joinTeam(userIds.allOn, teamIds.msTeams),
      joinTeam(userIds.disconnected, teamIds.disconnected),
      joinTeam(userIds.webhookWithoutSettings, teamIds.noSettings)
    ])
    .execute()

  // everything on: team events in the team's channel, the timer alert and the Team Health reminder to them directly
  await connectSlack(userIds.allOn, teamIds.sharedChannel, {
    ...everyTeamEventTo('C-shared'),
    MEETING_STAGE_TIME_LIMIT_END: slackUserIdOf(userIds.allOn),
    TEAM_HEALTH_RESPONSE_DUE: slackUserIdOf(userIds.allOn),
    TOPIC_SHARED: 'C-shared'
  })
  // a teammate posting to the same channel, whose timer alert goes to that channel too
  await connectSlack(userIds.sameChannel, teamIds.sharedChannel, {
    ...everyTeamEventTo('C-shared'),
    MEETING_STAGE_TIME_LIMIT_END: 'C-shared',
    TEAM_HEALTH_RESPONSE_DUE: slackUserIdOf(userIds.sameChannel)
  })
  // a teammate posting to another channel, with rows for only some events
  await connectSlack(userIds.otherChannel, teamIds.sharedChannel, {
    meetingStart: 'C-other',
    meetingEnd: 'C-other',
    MEETING_STAGE_TIME_LIMIT_END: 'C-stale-channel'
  })
  // some events on and some off, the same on two teams and different on a third
  const usualChoice = {
    meetingStart: 'C-usual',
    meetingEnd: null,
    MEETING_STAGE_TIME_LIMIT_START: 'C-usual',
    STANDUP_RESPONSE_SUBMITTED: null,
    MEETING_STAGE_TIME_LIMIT_END: 'C-usual',
    TEAM_HEALTH_RESPONSE_DUE: slackUserIdOf(userIds.mixed)
  }
  await connectSlack(userIds.mixed, teamIds.usual, usualChoice)
  await connectSlack(userIds.mixed, teamIds.sharedChannel, {
    ...usualChoice,
    meetingStart: 'C-mixed',
    MEETING_STAGE_TIME_LIMIT_START: 'C-mixed'
  })
  await connectSlack(userIds.mixed, teamIds.differs, {
    meetingStart: null,
    meetingEnd: 'C-differs',
    MEETING_STAGE_TIME_LIMIT_START: null,
    STANDUP_RESPONSE_SUBMITTED: 'C-differs',
    MEETING_STAGE_TIME_LIMIT_END: null,
    TEAM_HEALTH_RESPONSE_DUE: null
  })
  // the bot could not join their channel, so team events go to them directly
  await connectSlack(userIds.ownDm, teamIds.differs, {
    ...everyTeamEventTo(slackUserIdOf(userIds.ownDm)),
    MEETING_STAGE_TIME_LIMIT_END: 'D-bot-conversation',
    TEAM_HEALTH_RESPONSE_DUE: slackUserIdOf(userIds.ownDm)
  })
  // two channels on one team, which the new store cannot hold
  await connectSlack(userIds.twoChannels, teamIds.twoChannels, {
    ...everyTeamEventTo('C-most'),
    MEETING_STAGE_TIME_LIMIT_START: 'C-fewest',
    TEAM_HEALTH_RESPONSE_DUE: slackUserIdOf(userIds.twoChannels)
  })
  await connectSlack(userIds.slackAndWebhook, teamIds.slackAndWebhook, {
    ...everyTeamEventTo('C-with-webhook'),
    MEETING_STAGE_TIME_LIMIT_END: slackUserIdOf(userIds.slackAndWebhook)
  })
  // a disconnected Slack whose rows were left behind stays silent
  await connectSlack(
    userIds.disconnected,
    teamIds.disconnected,
    {...everyTeamEventTo('C-disconnected'), MEETING_STAGE_TIME_LIMIT_END: 'C-disconnected'},
    false
  )

  // the migration's own provider waits for credentials from the environment, so the logins here get one that works
  const slackProvider = await pg
    .insertInto('IntegrationProvider')
    .values({
      service: 'slack',
      authStrategy: 'oauth2',
      scope: 'org',
      orgId,
      clientId: 'clientId',
      clientSecret: 'clientSecret',
      serverBaseUrl: 'https://slack.com'
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  providerIds.slack = slackProvider.id
  providerIds.mattermost = await saveWebhookProvider(teamIds.slackAndWebhook, 'mattermost')
  providerIds.msTeams = await saveWebhookProvider(teamIds.msTeams, 'msTeams')
  providerIds.mattermostWithoutSettings = await saveWebhookProvider(
    teamIds.noSettings,
    'mattermost'
  )
  await pg
    .insertInto('TeamNotificationSettings')
    .values([
      {
        providerId: providerIds.mattermost,
        teamId: teamIds.slackAndWebhook,
        events: ['meetingStart', 'MEETING_STAGE_TIME_LIMIT_END']
      },
      {
        providerId: providerIds.msTeams,
        teamId: teamIds.msTeams,
        events: [...CHAT_EVENTS, 'TOPIC_SHARED']
      }
    ])
    .execute()
  await turnOnWebhook(
    userIds.slackAndWebhook,
    teamIds.slackAndWebhook,
    'mattermost',
    providerIds.mattermost
  )
  await turnOnWebhook(userIds.msTeamsFirst, teamIds.msTeams, 'msTeams', providerIds.msTeams)
  await turnOnWebhook(userIds.msTeamsSecond, teamIds.msTeams, 'msTeams', providerIds.msTeams)
  await turnOnWebhook(
    userIds.webhookWithoutSettings,
    teamIds.noSettings,
    'mattermost',
    providerIds.mattermostWithoutSettings
  )
})

afterAll(async () => {
  await pg.deleteFrom('Team').where('orgId', '=', orgId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', 'in', everyUserId).execute()
  await pg.destroy()
})

test('every delivery is the same after the settings move to the new store', async () => {
  const oldDeliveries = await readOldDeliveries()

  await backfillNotificationSettings(pg, everyUserId)
  await backfillSlackLogins(pg, providerIds.slack, everyUserId)
  await backfillWebhookLogins(pg, everyUserId)
  const newDeliveries = await readNewDeliveries()

  // the one thing the new store cannot hold: a second channel on one team, which follows the team's usual channel
  const movedPost = `slack ${teamIds.twoChannels} MEETING_STAGE_TIME_LIMIT_START`
  expect(oldDeliveries[movedPost]).toEqual(['C-fewest'])
  expect(newDeliveries[movedPost]).toEqual(['C-most'])
  expect({...newDeliveries, [movedPost]: null}).toEqual({...oldDeliveries, [movedPost]: null})
})

test('the old settings in this test deliver what each case is meant to cover', async () => {
  const oldDeliveries = await readOldDeliveries()
  const {sharedChannel, differs, slackAndWebhook, msTeams, disconnected, noSettings} = teamIds

  expect(oldDeliveries[`slack ${sharedChannel} meetingStart`]).toEqual([
    'C-mixed',
    'C-other',
    'C-shared'
  ])
  expect(oldDeliveries[`slack ${sharedChannel} STANDUP_RESPONSE_SUBMITTED`]).toEqual(['C-shared'])
  expect(oldDeliveries[`slack ${sharedChannel} MEETING_STAGE_TIME_LIMIT_END`]).toEqual(
    ['C-shared', 'C-stale-channel', 'C-usual', slackUserIdOf(userIds.allOn)].sort()
  )
  expect(oldDeliveries[`slack ${differs} meetingStart`]).toEqual([slackUserIdOf(userIds.ownDm)])
  expect(oldDeliveries[`slack ${differs} meetingEnd`]).toEqual(
    ['C-differs', slackUserIdOf(userIds.ownDm)].sort()
  )
  expect(oldDeliveries[`slack ${disconnected} meetingStart`]).toEqual([])
  expect(oldDeliveries[`mattermost ${slackAndWebhook} meetingStart`]).toEqual([
    providerIds.mattermost
  ])
  expect(oldDeliveries[`mattermost ${slackAndWebhook} meetingEnd`]).toEqual([])
  expect(oldDeliveries[`mattermost ${noSettings} meetingStart`]).toEqual([])
  expect(oldDeliveries[`msTeams ${msTeams} TEAM_HEALTH_RESPONSE_DUE`]).toEqual([
    providerIds.msTeams
  ])
  expect(oldDeliveries[`summary email ${sharedChannel}`]).not.toContain(userIds.noSummaryEmail)
  expect(oldDeliveries[`summary email ${sharedChannel}`]).toContain(userIds.allOn)
  expect(oldDeliveries[`page email ${userIds.noPageEmail}`]).toBe(false)
  expect(oldDeliveries[`team health dm ${differs} ${userIds.mixed}`]).toBe(false)
  expect(oldDeliveries[`team health dm ${msTeams} ${userIds.allOn}`]).toBe(true)
})

test('each workspace a user connected is one login that keeps the teams it was connected from', async () => {
  const readSlackLogin = async (userId: string) => {
    const logins = await pg
      .selectFrom('Integration')
      .select([
        'id',
        'providerUserId',
        'accountName',
        'isActive',
        'isDefault',
        'accessToken',
        'meta'
      ])
      .where('userId', '=', userId)
      .where('service', '=', 'slack')
      .execute()
    expect(logins).toHaveLength(1)
    const places = await pg
      .selectFrom('IntegrationAssignment')
      .select('teamId')
      .where('integrationId', '=', logins[0]!.id)
      .orderBy('teamId')
      .execute()
    return {...logins[0]!, teamIds: places.map(({teamId}) => teamId)}
  }

  expect(await readSlackLogin(userIds.mixed)).toMatchObject({
    providerUserId: 'W-workspace',
    accountName: userIds.mixed,
    isActive: true,
    isDefault: false,
    accessToken: 'xoxb-token',
    meta: {
      slackTeamName: 'Workspace',
      slackUserId: slackUserIdOf(userIds.mixed),
      botUserId: 'bot'
    },
    teamIds: [teamIds.sharedChannel, teamIds.differs, teamIds.usual].sort()
  })
  // a workspace that was disconnected gives no token, and stays for the reports to count
  expect(await readSlackLogin(userIds.disconnected)).toMatchObject({
    isActive: false,
    accessToken: null,
    teamIds: [teamIds.disconnected]
  })
})
