import {sql} from 'kysely'
import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import generateUID from '../../generateUID'
import {SlackServerIntegration} from '../../integrations/slack/SlackServerIntegration'
import getKysely from '../../postgres/getKysely'
import {backfillMattermostChannelLinks} from '../../postgres/migrations/2026-12-19T00:00:00.000Z_moveMattermostChannelLinksToLogins'
import loadNotifyTargets from '../loadNotifyTargets'

/*
  Proves that giving each channel the Mattermost plugin linked an owner changes nothing anyone receives.
  It links channels the way the plugin did, works out what the old rule posted, runs the migration's backfill
  and compares what the new loader posts, along with the webhooks and Slack channels the owners already had
*/
const pg = getKysely()
const uid = generateUID()
const orgId = `mmLinkOrg|${uid}`
const serverBaseUrl = 'https://mattermost.example.com'
const teamIds = {
  oneLink: `mmLinkTeam1|${uid}`,
  twoLinks: `mmLinkTeam2|${uid}`,
  mutedLead: `mmLinkTeam3|${uid}`,
  leadWithWebhook: `mmLinkTeam4|${uid}`,
  slackDefault: `mmLinkTeam5|${uid}`,
  previousServer: `mmLinkTeam6|${uid}`,
  mattermostOff: `mmLinkTeam7|${uid}`,
  nobodyCanOwn: `mmLinkTeam8|${uid}`
}
const userIds = {
  lead: `mmLinkLead|${uid}`,
  member: `mmLinkMember|${uid}`,
  laterMember: `mmLinkLater|${uid}`,
  mutedLead: `mmLinkMuted|${uid}`,
  webhookLead: `mmLinkWebhook|${uid}`,
  slackLead: `mmLinkSlack|${uid}`,
  offLead: `mmLinkOff|${uid}`
}
const everyTeamId = Object.values(teamIds)
const everyUserId = Object.values(userIds)

const LINK_EVENTS = [
  'meetingStart',
  'meetingEnd',
  'MEETING_STAGE_TIME_LIMIT_START',
  'MEETING_STAGE_TIME_LIMIT_END',
  'TEAM_HEALTH_RESPONSE_DUE'
] as const
type LinkEvent = (typeof LINK_EVENTS)[number]

const providerIds = {plugin: 0, webhook: 0, slack: 0}
const {getDirectChannelId: getSlackDirectChannelId} = new SlackServerIntegration().capabilities
  .notify

const linkChannel = (
  teamId: string,
  channelId: string,
  events: readonly LinkEvent[] = LINK_EVENTS,
  linkServerBaseUrl = serverBaseUrl
) =>
  pg
    .insertInto('TeamNotificationSettings')
    .values({
      providerId: providerIds.plugin,
      teamId,
      channelId,
      events: [...events],
      webhookToken: `token-${channelId}`,
      serverBaseUrl: linkServerBaseUrl
    })
    .execute()

/* The rule as it was before the move: every linked channel of the team's pinned server whose link has the event on */
const oldLinkedChannelIds = async (teamId: string, event: LinkEvent) => {
  const rows = await pg
    .selectFrom('TeamNotificationSettings')
    .select('channelId')
    .where('teamId', '=', teamId)
    .where('providerId', '=', providerIds.plugin)
    .where('channelId', 'is not', null)
    .where('serverBaseUrl', '=', serverBaseUrl)
    .where(sql<boolean>`${event}::"SlackNotificationEventEnum" = ANY("events")`)
    .execute()
  return rows.map(({channelId}) => channelId).sort()
}

const readNewDeliveries = async () => {
  const dataLoader = getNewDataLoader('mattermostChannelLinksBackfill.test')
  const deliveries: Record<string, unknown> = {}
  for (const teamId of everyTeamId) {
    for (const event of LINK_EVENTS) {
      const mattermostTargets = await loadNotifyTargets({dataLoader, teamId, event}, 'mattermost')
      deliveries[`plugin ${teamId} ${event}`] = mattermostTargets
        .filter(({provider}) => provider.id === providerIds.plugin)
        .map(({channelId}) => channelId)
        .sort()
      deliveries[`webhook ${teamId} ${event}`] = mattermostTargets
        .filter(({provider}) => provider.authStrategy === 'webhook')
        .map(({provider}) => provider.id)
      const slackTargets = await loadNotifyTargets(
        {dataLoader, teamId, event},
        'slack',
        getSlackDirectChannelId
      )
      deliveries[`slack ${teamId} ${event}`] = slackTargets.map(({channelId}) => channelId).sort()
    }
  }
  dataLoader.dispose()
  return deliveries
}

const byChannelId = (channelA: {channelId: string | null}, channelB: {channelId: string | null}) =>
  (channelA.channelId ?? '').localeCompare(channelB.channelId ?? '')

const readOwners = async () => {
  const channels = await pg
    .selectFrom('NotificationChannel')
    .innerJoin('Integration', 'Integration.id', 'NotificationChannel.integrationId')
    .select([
      'NotificationChannel.userId',
      'NotificationChannel.teamId',
      'NotificationChannel.channelId'
    ])
    .where('Integration.providerId', '=', providerIds.plugin)
    .where('NotificationChannel.teamId', 'in', everyTeamId)
    .execute()
  return channels.sort(byChannelId)
}

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values(
      everyUserId.map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: id
      }))
    )
    .execute()
  await pg.insertInto('Organization').values({id: orgId, name: 'Mattermost Link Org'}).execute()
  await pg
    .insertInto('Team')
    .values(everyTeamId.map((id) => ({id, name: id, orgId})))
    .execute()
  const joinTeam = (
    userId: string,
    teamId: string,
    joinedAt: string,
    role: {isLead?: boolean; isNotificationMuted?: boolean} = {}
  ) => ({id: `${userId}::${teamId}`, userId, teamId, createdAt: new Date(joinedAt), ...role})
  await pg
    .insertInto('TeamMember')
    .values([
      joinTeam(userIds.member, teamIds.oneLink, '2026-01-01'),
      joinTeam(userIds.lead, teamIds.oneLink, '2026-02-01', {isLead: true}),
      joinTeam(userIds.lead, teamIds.twoLinks, '2026-01-01', {isLead: true}),
      joinTeam(userIds.laterMember, teamIds.twoLinks, '2026-03-01'),
      joinTeam(userIds.member, teamIds.twoLinks, '2026-02-01'),
      joinTeam(userIds.mutedLead, teamIds.mutedLead, '2026-01-01', {
        isLead: true,
        isNotificationMuted: true
      }),
      joinTeam(userIds.member, teamIds.mutedLead, '2026-02-01'),
      joinTeam(userIds.webhookLead, teamIds.leadWithWebhook, '2026-01-01', {isLead: true}),
      joinTeam(userIds.member, teamIds.leadWithWebhook, '2026-02-01'),
      joinTeam(userIds.slackLead, teamIds.slackDefault, '2026-01-01', {isLead: true}),
      joinTeam(userIds.lead, teamIds.previousServer, '2026-01-01', {isLead: true}),
      joinTeam(userIds.offLead, teamIds.mattermostOff, '2026-01-01', {isLead: true}),
      joinTeam(userIds.mutedLead, teamIds.nobodyCanOwn, '2026-01-01', {
        isLead: true,
        isNotificationMuted: true
      })
    ])
    .execute()

  const pluginProvider = await pg
    .insertInto('IntegrationProvider')
    .values({
      service: 'mattermost',
      authStrategy: 'sharedSecret',
      scope: 'org',
      orgId,
      serverBaseUrl
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  providerIds.plugin = pluginProvider.id

  await linkChannel(teamIds.oneLink, 'C-one')
  await linkChannel(teamIds.twoLinks, 'C-two-all')
  await linkChannel(teamIds.twoLinks, 'C-two-end', ['meetingEnd'])
  await linkChannel(teamIds.mutedLead, 'C-muted', ['meetingStart', 'meetingEnd'])
  await linkChannel(teamIds.leadWithWebhook, 'C-beside-webhook')
  await linkChannel(teamIds.slackDefault, 'C-beside-slack')
  await linkChannel(
    teamIds.previousServer,
    'C-previous',
    LINK_EVENTS,
    'https://previous.example.com'
  )
  await linkChannel(teamIds.mattermostOff, 'C-off-by-choice')
  await linkChannel(teamIds.nobodyCanOwn, 'C-nobody')

  // a lead who already posts to Mattermost for the team with a webhook
  const webhookProvider = await pg
    .insertInto('IntegrationProvider')
    .values({
      service: 'mattermost',
      authStrategy: 'webhook',
      scope: 'team',
      teamId: teamIds.leadWithWebhook,
      webhookUrl: 'https://mattermost.example.com/hooks/abc'
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  providerIds.webhook = webhookProvider.id
  const webhookLogin = await pg
    .insertInto('Integration')
    .values({userId: userIds.webhookLead, providerId: webhookProvider.id, service: 'mattermost'})
    .returning('id')
    .executeTakeFirstOrThrow()
  await pg
    .insertInto('NotificationChannel')
    .values({
      userId: userIds.webhookLead,
      teamId: teamIds.leadWithWebhook,
      service: 'mattermost',
      integrationId: webhookLogin.id
    })
    .execute()

  // a lead whose Slack posts for every team of the organization from its default channel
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
  const slackLogin = await pg
    .insertInto('Integration')
    .values({
      userId: userIds.slackLead,
      providerId: slackProvider.id,
      service: 'slack',
      providerUserId: 'W-workspace',
      accessToken: 'xoxb-token',
      meta: {slackTeamName: 'Workspace', slackUserId: 'U-slack-lead', botUserId: 'B-bot'}
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  await pg
    .insertInto('NotificationChannel')
    .values({
      userId: userIds.slackLead,
      orgId,
      service: 'slack',
      integrationId: slackLogin.id,
      channelId: 'C-slack-default'
    })
    .execute()

  // a lead who turned Mattermost off for meetings ending, which only reached webhooks until now
  await pg
    .insertInto('NotificationPreference')
    .values({
      userId: userIds.offLead,
      teamId: null,
      event: 'meetingEnd',
      ways: sql`ARRAY['email']::"NotificationWayEnum"[]`
    })
    .execute()
})

afterAll(async () => {
  await pg.deleteFrom('Team').where('orgId', '=', orgId).execute()
  await pg.deleteFrom('IntegrationProvider').where('id', 'in', Object.values(providerIds)).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', 'in', everyUserId).execute()
  await pg.destroy()
})

test('every linked channel, webhook and Slack channel gets what it got before', async () => {
  const deliveriesBefore = await readNewDeliveries()
  const oldLinkDeliveries: Record<string, unknown> = {}
  for (const teamId of everyTeamId) {
    for (const event of LINK_EVENTS) {
      oldLinkDeliveries[`plugin ${teamId} ${event}`] = await oldLinkedChannelIds(teamId, event)
    }
  }

  const unownedLinks = await backfillMattermostChannelLinks(pg, everyTeamId)
  const deliveriesAfter = await readNewDeliveries()

  // the one link nobody can own: its team's only member muted the team, so it stops posting
  expect(unownedLinks).toEqual([{teamId: teamIds.nobodyCanOwn, channelId: 'C-nobody'}])
  const unownedPosts = Object.fromEntries(
    LINK_EVENTS.map((event) => [`plugin ${teamIds.nobodyCanOwn} ${event}`, null])
  )
  for (const event of LINK_EVENTS) {
    expect(oldLinkDeliveries[`plugin ${teamIds.nobodyCanOwn} ${event}`]).toEqual(['C-nobody'])
    expect(deliveriesAfter[`plugin ${teamIds.nobodyCanOwn} ${event}`]).toEqual([])
  }
  expect({...deliveriesAfter, ...unownedPosts}).toEqual({
    ...deliveriesBefore,
    ...oldLinkDeliveries,
    ...unownedPosts
  })
})

test('the old links in this test post what each case is meant to cover', async () => {
  expect(await oldLinkedChannelIds(teamIds.twoLinks, 'meetingStart')).toEqual(['C-two-all'])
  expect(await oldLinkedChannelIds(teamIds.twoLinks, 'meetingEnd')).toEqual([
    'C-two-all',
    'C-two-end'
  ])
  expect(await oldLinkedChannelIds(teamIds.mutedLead, 'MEETING_STAGE_TIME_LIMIT_END')).toEqual([])
  expect(await oldLinkedChannelIds(teamIds.previousServer, 'meetingStart')).toEqual([])
  expect(await oldLinkedChannelIds(teamIds.mattermostOff, 'meetingEnd')).toEqual([
    'C-off-by-choice'
  ])
})

test('the lead owns a link unless they are muted or already post to Mattermost for the team', async () => {
  expect(await readOwners()).toEqual(
    [
      {userId: userIds.member, teamId: teamIds.leadWithWebhook, channelId: 'C-beside-webhook'},
      {userId: userIds.slackLead, teamId: teamIds.slackDefault, channelId: 'C-beside-slack'},
      {userId: userIds.member, teamId: teamIds.mutedLead, channelId: 'C-muted'},
      {userId: userIds.offLead, teamId: teamIds.mattermostOff, channelId: 'C-off-by-choice'},
      {userId: userIds.lead, teamId: teamIds.oneLink, channelId: 'C-one'},
      {userId: userIds.lead, teamId: teamIds.twoLinks, channelId: 'C-two-all'},
      {userId: userIds.member, teamId: teamIds.twoLinks, channelId: 'C-two-end'}
    ].sort(byChannelId)
  )
  const tokens = await pg
    .selectFrom('Integration')
    .select(['providerUserId', 'accessToken'])
    .where('providerId', '=', providerIds.plugin)
    .where('providerUserId', '=', 'C-one')
    .execute()
  expect(tokens).toEqual([{providerUserId: 'C-one', accessToken: 'token-C-one'}])
})

test('running it again moves nothing twice', async () => {
  const ownersBefore = await readOwners()
  await backfillMattermostChannelLinks(pg, everyTeamId)
  expect(await readOwners()).toEqual(ownersBefore)
})
