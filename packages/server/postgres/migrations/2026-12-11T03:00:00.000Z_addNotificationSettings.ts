import {type Kysely, sql} from 'kysely'

type NotificationWay = 'app' | 'email' | 'push' | 'slack' | 'mattermost' | 'msTeams'

// What each event sent, and how, before a user could choose. Frozen here: the server's own table may change later
const DEFAULT_WAYS: Record<string, NotificationWay[]> = {
  meetingStart: ['push', 'slack', 'mattermost', 'msTeams'],
  meetingEnd: ['email', 'slack', 'mattermost', 'msTeams'],
  MEETING_STAGE_TIME_LIMIT_START: ['slack', 'mattermost', 'msTeams'],
  STANDUP_RESPONSE_SUBMITTED: ['slack'],
  MENTIONED: ['app', 'email', 'push', 'slack'],
  TASK_ASSIGNED: ['app', 'email'],
  MEETING_STAGE_TIME_LIMIT_END: ['app', 'push', 'slack', 'mattermost', 'msTeams'],
  TEAM_HEALTH_RESPONSE_DUE: ['app', 'email', 'push', 'slack', 'mattermost', 'msTeams'],
  PAGE_SHARED: ['app', 'email']
}
const SLACK_TEAM_EVENTS = [
  'meetingStart',
  'meetingEnd',
  'MEETING_STAGE_TIME_LIMIT_START',
  'STANDUP_RESPONSE_SUBMITTED'
]
// Slack posted these wherever the member's own row pointed, so a user's usual choice becomes their choice for all teams
const SLACK_POSTED_EVENTS = [...SLACK_TEAM_EVENTS, 'MEETING_STAGE_TIME_LIMIT_END']
const WEBHOOK_EVENTS = [
  'meetingStart',
  'meetingEnd',
  'MEETING_STAGE_TIME_LIMIT_START',
  'MEETING_STAGE_TIME_LIMIT_END',
  'TEAM_HEALTH_RESPONSE_DUE'
]
const INSERT_BATCH_SIZE = 1000

const isSameWays = (ways: Set<NotificationWay>, otherWays: Iterable<NotificationWay>) => {
  const others = new Set(otherWays)
  return ways.size === others.size && [...ways].every((way) => others.has(way))
}

const mostCommon = (values: string[]) => {
  const counts = new Map<string, number>()
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1))
  return [...counts.entries()].sort(([, countA], [, countB]) => countB - countA)[0]?.[0] ?? null
}

interface SlackMembership {
  userId: string
  teamId: string
  slackTeamId: string
  slackUserId: string
  defaultTeamChannelId: string
}

/**
 * Moves what each user chose per team (Slack's per-event rows, a webhook's events, the two email switches)
 * into NotificationPreference and NotificationChannel so that every delivery stays as it was.
 * userIds limits it to those users, which only a test needs
 */
export const backfillNotificationSettings = async (db: Kysely<any>, userIds?: string[]) => {
  if (userIds?.length === 0) return
  const slackMemberships: SlackMembership[] = await db
    .selectFrom('SlackAuth')
    .select(['userId', 'teamId', 'slackTeamId', 'slackUserId', 'defaultTeamChannelId'])
    .where('isActive', '=', true)
    .$if(!!userIds, (qb) => qb.where('userId', 'in', userIds!))
    .execute()
  const slackNotifications: {
    userId: string
    teamId: string
    event: string
    channelId: string | null
  }[] = await db
    .selectFrom('SlackNotification')
    .select(['userId', 'teamId', 'event', 'channelId'])
    .$if(!!userIds, (qb) => qb.where('userId', 'in', userIds!))
    .execute()
  const webhookLogins: {
    userId: string
    teamId: string
    service: NotificationWay
    providerId: number
  }[] = await db
    .selectFrom('IntegrationAssignment')
    .innerJoin('Integration', 'Integration.id', 'IntegrationAssignment.integrationId')
    .innerJoin('IntegrationProvider', 'IntegrationProvider.id', 'Integration.providerId')
    .select([
      'Integration.userId',
      'IntegrationAssignment.teamId',
      sql<NotificationWay>`"Integration"."service"::text`.as('service'),
      'Integration.providerId'
    ])
    .where('Integration.isActive', '=', true)
    .where('Integration.service', 'in', ['mattermost', 'msTeams'])
    .where('IntegrationProvider.authStrategy', '=', 'webhook')
    .where('IntegrationAssignment.teamId', 'is not', null)
    .$if(!!userIds, (qb) => qb.where('Integration.userId', 'in', userIds!))
    .execute()
  const webhookSettings: {providerId: number; teamId: string; events: string[]}[] =
    webhookLogins.length === 0
      ? []
      : await db
          .selectFrom('TeamNotificationSettings')
          .select(['providerId', 'teamId', sql<string[]>`events::text[]`.as('events')])
          .where('channelId', 'is', null)
          .where('providerId', 'in', [...new Set(webhookLogins.map(({providerId}) => providerId))])
          .execute()
  const emailOptOuts: {id: string; sendSummaryEmail: boolean; sendPageInvitationEmail: boolean}[] =
    await db
      .selectFrom('User')
      .select(['id', 'sendSummaryEmail', 'sendPageInvitationEmail'])
      .where((eb) =>
        eb.or([eb('sendSummaryEmail', '=', false), eb('sendPageInvitationEmail', '=', false)])
      )
      .$if(!!userIds, (qb) => qb.where('id', 'in', userIds!))
      .execute()

  const allTeamsWaysByUserId = new Map<string, Map<string, Set<NotificationWay>>>()
  const teamWaysByUserId = new Map<string, Map<string, Set<NotificationWay>>>()
  const allTeamsWays = (userId: string, event: string) => {
    const waysByEvent = allTeamsWaysByUserId.get(userId) ?? new Map<string, Set<NotificationWay>>()
    allTeamsWaysByUserId.set(userId, waysByEvent)
    const ways = waysByEvent.get(event) ?? new Set(DEFAULT_WAYS[event])
    waysByEvent.set(event, ways)
    return ways
  }
  // a team's row replaces the all-teams row, so it starts from the user's choices for all teams
  const teamWays = (userId: string, teamId: string, event: string) => {
    const waysByTeamEvent = teamWaysByUserId.get(userId) ?? new Map<string, Set<NotificationWay>>()
    teamWaysByUserId.set(userId, waysByTeamEvent)
    const key = JSON.stringify([teamId, event])
    const ways = waysByTeamEvent.get(key) ?? new Set(allTeamsWays(userId, event))
    waysByTeamEvent.set(key, ways)
    return ways
  }

  emailOptOuts.forEach(({id: userId, sendSummaryEmail, sendPageInvitationEmail}) => {
    if (!sendSummaryEmail) allTeamsWays(userId, 'meetingEnd').delete('email')
    if (!sendPageInvitationEmail) allTeamsWays(userId, 'PAGE_SHARED').delete('email')
  })

  const channelByMemberEvent = new Map<string, string | null>()
  slackNotifications.forEach(({userId, teamId, event, channelId}) => {
    channelByMemberEvent.set(JSON.stringify([userId, teamId, event]), channelId)
  })
  const postedChannel = ({userId, teamId}: SlackMembership, event: string) =>
    channelByMemberEvent.get(JSON.stringify([userId, teamId, event])) ?? null
  const membershipsByUserId = new Map<string, SlackMembership[]>()
  slackMemberships.forEach((membership) => {
    membershipsByUserId.set(membership.userId, [
      ...(membershipsByUserId.get(membership.userId) ?? []),
      membership
    ])
  })
  membershipsByUserId.forEach((memberships, userId) => {
    SLACK_POSTED_EVENTS.forEach((event) => {
      const onCount = memberships.filter((membership) => postedChannel(membership, event)).length
      if (onCount * 2 < memberships.length) allTeamsWays(userId, event).delete('slack')
    })
  })
  slackMemberships.forEach((membership) => {
    const {userId, teamId} = membership
    SLACK_POSTED_EVENTS.forEach((event) => {
      const isOn = !!postedChannel(membership, event)
      if (isOn === allTeamsWays(userId, event).has('slack')) return
      const ways = teamWays(userId, teamId, event)
      if (isOn) ways.add('slack')
      else ways.delete('slack')
    })
    // a direct message went out unless this member's row for the team said no, so the choice stays with the team
    const teamHealthKey = JSON.stringify([userId, teamId, 'TEAM_HEALTH_RESPONSE_DUE'])
    if (channelByMemberEvent.has(teamHealthKey) && !channelByMemberEvent.get(teamHealthKey)) {
      teamWays(userId, teamId, 'TEAM_HEALTH_RESPONSE_DUE').delete('slack')
    }
  })

  webhookLogins.forEach(({userId, teamId, service, providerId}) => {
    const settings = webhookSettings.find(
      (setting) => setting.providerId === providerId && setting.teamId === teamId
    )
    WEBHOOK_EVENTS.forEach((event) => {
      if (!settings?.events.includes(event)) teamWays(userId, teamId, event).delete(service)
    })
  })

  const preferences = [
    ...[...allTeamsWaysByUserId.entries()].flatMap(([userId, waysByEvent]) =>
      [...waysByEvent.entries()]
        .filter(([event, ways]) => !isSameWays(ways, DEFAULT_WAYS[event]!))
        .map(([event, ways]) => ({userId, teamId: null, event, ways: [...ways]}))
    ),
    ...[...teamWaysByUserId.entries()].flatMap(([userId, waysByTeamEvent]) =>
      [...waysByTeamEvent.entries()]
        .map(([key, ways]) => {
          const [teamId, event] = JSON.parse(key) as [string, string]
          return {userId, teamId, event, ways}
        })
        .filter(({event, ways}) => !isSameWays(ways, allTeamsWays(userId, event)))
        .map((preference) => ({...preference, ways: [...preference.ways]}))
    )
  ]
  const channels = [
    ...slackMemberships.map((membership) => {
      const {userId, teamId, slackTeamId, slackUserId, defaultTeamChannelId} = membership
      const teamChannelIds = SLACK_TEAM_EVENTS.map((event) => postedChannel(membership, event))
      const timerEndChannelId = postedChannel(membership, 'MEETING_STAGE_TIME_LIMIT_END')
      return {
        userId,
        teamId,
        service: 'slack',
        connectionId: slackTeamId,
        channelId:
          mostCommon(teamChannelIds.filter((channelId) => channelId !== null)) ??
          defaultTeamChannelId,
        // the timer alert went wherever this member's row pointed, which was not always their direct messages
        directChannelId: timerEndChannelId === slackUserId ? null : timerEndChannelId
      }
    }),
    ...webhookLogins.map(({userId, teamId, service, providerId}) => ({
      userId,
      teamId,
      service,
      connectionId: String(providerId),
      channelId: null,
      directChannelId: null
    }))
  ]

  for (let start = 0; start < preferences.length; start += INSERT_BATCH_SIZE) {
    await db
      .insertInto('NotificationPreference')
      .values(
        preferences.slice(start, start + INSERT_BATCH_SIZE).map(({ways, ...preference}) => ({
          ...preference,
          ways: sql`${ways}::"NotificationWayEnum"[]`
        }))
      )
      .onConflict((oc) => oc.doNothing())
      .execute()
  }
  for (let start = 0; start < channels.length; start += INSERT_BATCH_SIZE) {
    await db
      .insertInto('NotificationChannel')
      .values(channels.slice(start, start + INSERT_BATCH_SIZE))
      .onConflict((oc) => oc.doNothing())
      .execute()
  }
}

// What a user receives was kept in four places: SlackNotification, TeamNotificationSettings, SlackAuth.defaultTeamChannelId
// and two columns of User. It now lives in NotificationPreference and NotificationChannel. The old tables and columns are
// left in place, unread, except TeamNotificationSettings rows with a channel, which still link Mattermost plugin channels
// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    DO $$ BEGIN
      CREATE TYPE "NotificationEventEnum" AS ENUM (
        'meetingStart',
        'meetingEnd',
        'MEETING_STAGE_TIME_LIMIT_START',
        'STANDUP_RESPONSE_SUBMITTED',
        'MENTIONED',
        'TASK_ASSIGNED',
        'MEETING_STAGE_TIME_LIMIT_END',
        'TEAM_HEALTH_RESPONSE_DUE',
        'PAGE_SHARED'
      );
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;
    DO $$ BEGIN
      CREATE TYPE "NotificationWayEnum" AS ENUM ('app', 'email', 'push', 'slack', 'mattermost', 'msTeams');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;

    CREATE TABLE IF NOT EXISTS "NotificationPreference" (
      "id" INT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      "userId" VARCHAR(100) NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
      "teamId" VARCHAR(100) REFERENCES "Team"("id") ON DELETE CASCADE,
      "event" "NotificationEventEnum" NOT NULL,
      "ways" "NotificationWayEnum"[] NOT NULL,
      CONSTRAINT "NotificationPreference_userId_teamId_event_key" UNIQUE NULLS NOT DISTINCT ("userId", "teamId", "event")
    );
    CREATE INDEX IF NOT EXISTS "idx_NotificationPreference_teamId" ON "NotificationPreference" ("teamId");

    CREATE TABLE IF NOT EXISTS "NotificationChannel" (
      "id" INT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      "userId" VARCHAR(100) NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
      "orgId" VARCHAR(100) REFERENCES "Organization"("id") ON DELETE CASCADE,
      "teamId" VARCHAR(100) REFERENCES "Team"("id") ON DELETE CASCADE,
      "service" "NotificationWayEnum",
      "connectionId" VARCHAR(255),
      "channelId" VARCHAR(255),
      "directChannelId" VARCHAR(255),
      "channelName" VARCHAR(255),
      CONSTRAINT "NotificationChannel_one_place" CHECK (num_nonnulls("orgId", "teamId") = 1),
      CONSTRAINT "NotificationChannel_chat_service" CHECK ("service" IN ('slack', 'mattermost', 'msTeams'))
    );
    CREATE UNIQUE INDEX IF NOT EXISTS "idx_NotificationChannel_team" ON "NotificationChannel" ("userId", "teamId", "service")
      NULLS NOT DISTINCT WHERE "teamId" IS NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS "idx_NotificationChannel_org" ON "NotificationChannel" ("userId", "orgId", "service")
      NULLS NOT DISTINCT WHERE "orgId" IS NOT NULL;
    CREATE INDEX IF NOT EXISTS "idx_NotificationChannel_teamId" ON "NotificationChannel" ("teamId");
    CREATE INDEX IF NOT EXISTS "idx_NotificationChannel_orgId" ON "NotificationChannel" ("orgId");

    ALTER TABLE "TeamMember" ADD COLUMN IF NOT EXISTS "isNotificationMuted" BOOLEAN NOT NULL DEFAULT FALSE;
  `.execute(db)

  await backfillNotificationSettings(db)
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`
    ALTER TABLE "TeamMember" DROP COLUMN IF EXISTS "isNotificationMuted";
    DROP TABLE IF EXISTS "NotificationChannel";
    DROP TABLE IF EXISTS "NotificationPreference";
    DROP TYPE IF EXISTS "NotificationWayEnum";
    DROP TYPE IF EXISTS "NotificationEventEnum";
  `.execute(db)
}
