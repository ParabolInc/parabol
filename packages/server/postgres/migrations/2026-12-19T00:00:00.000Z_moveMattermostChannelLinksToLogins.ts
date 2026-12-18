import {type Kysely, sql} from 'kysely'

type NotificationWay = 'app' | 'email' | 'push' | 'slack' | 'mattermost' | 'msTeams'

// Each event the plugin posted to a linked channel, with what it went to before a user chose otherwise.
// Frozen here: the server's own table may change later
const DEFAULT_WAYS: Record<string, NotificationWay[]> = {
  meetingStart: ['push', 'slack', 'mattermost', 'msTeams'],
  meetingEnd: ['email', 'slack', 'mattermost', 'msTeams'],
  MEETING_STAGE_TIME_LIMIT_START: ['slack', 'mattermost', 'msTeams'],
  MEETING_STAGE_TIME_LIMIT_END: ['app', 'push', 'slack', 'mattermost', 'msTeams'],
  TEAM_HEALTH_RESPONSE_DUE: ['app', 'email', 'push', 'slack', 'mattermost', 'msTeams']
}

interface ChannelLink {
  teamId: string
  orgId: string
  providerId: number
  channelId: string
  webhookToken: string | null
  events: string[]
}

interface ChannelRow {
  userId: string
  teamId: string | null
  orgId: string | null
  service: string | null
  integrationId: number | null
  connectionId: string | null
  channelId: string | null
  directChannelId: string | null
  channelName: string | null
}

interface PreferenceRow {
  userId: string
  teamId: string | null
  event: string
  ways: NotificationWay[]
}

const pluginProviderOf = (scope: 'org' | 'global') => sql`(
  SELECT "id" FROM "IntegrationProvider"
  WHERE "service" = 'mattermost' AND "authStrategy" = 'sharedSecret' AND "isActive" AND "scope" = ${scope}
    ${scope === 'org' ? sql`AND "orgId" = "Team"."orgId"` : sql``}
  ORDER BY "id"
  LIMIT 1
)`

/**
 * Gives each channel the Mattermost plugin linked to a team an owner: a login of theirs for the channel, which is
 * their Mattermost channel for the team, with their Mattermost choices for the team set to the link's events, so
 * each channel keeps getting what it got. The owner is the team lead, else the member who joined first, of those
 * who are not muted and have neither a Mattermost channel of their own for the team nor a choice to post nowhere.
 * Returns the links nobody could own, which stop posting. teamIds limits it to those teams, which only a test needs
 */
export const backfillMattermostChannelLinks = async (db: Kysely<any>, teamIds?: string[]) => {
  const unownedLinks: {teamId: string; channelId: string}[] = []
  if (teamIds?.length === 0) return unownedLinks
  // the plugin only posted a team's links to the server its organization pinned, else to the instance's own,
  // and a link it could not sign, or one made on a server the organization had left, never posted
  const {rows: links} = await sql<ChannelLink>`
    SELECT "TeamNotificationSettings"."teamId", "Team"."orgId", "TeamNotificationSettings"."providerId",
      "TeamNotificationSettings"."channelId", "TeamNotificationSettings"."webhookToken",
      "TeamNotificationSettings"."events"::text[] AS "events"
    FROM "TeamNotificationSettings"
    JOIN "Team" ON "Team"."id" = "TeamNotificationSettings"."teamId"
    JOIN "IntegrationProvider" ON "IntegrationProvider"."id" = "TeamNotificationSettings"."providerId"
    WHERE "TeamNotificationSettings"."channelId" IS NOT NULL
      AND "IntegrationProvider"."id" = coalesce(${pluginProviderOf('org')}, ${pluginProviderOf('global')})
      AND ("IntegrationProvider"."scope" = 'global'
        OR "TeamNotificationSettings"."serverBaseUrl" IS NOT DISTINCT FROM "IntegrationProvider"."serverBaseUrl")
      AND ("IntegrationProvider"."sharedSecret" IS NOT NULL OR "TeamNotificationSettings"."webhookToken" IS NOT NULL)
      ${teamIds ? sql`AND "TeamNotificationSettings"."teamId" = ANY(${teamIds}::text[])` : sql``}
    ORDER BY "TeamNotificationSettings"."id"
  `.execute(db)
  if (links.length === 0) return unownedLinks

  const linkTeamIds = [...new Set(links.map(({teamId}) => teamId))]
  const linkOrgIds = [...new Set(links.map(({orgId}) => orgId))]
  const members: {userId: string; teamId: string; isNotificationMuted: boolean}[] = await db
    .selectFrom('TeamMember')
    .select(['userId', 'teamId', 'isNotificationMuted'])
    .where('teamId', 'in', linkTeamIds)
    .where('isNotRemoved', '=', true)
    .orderBy('isLead', 'desc')
    .orderBy('createdAt')
    .orderBy('id')
    .execute()
  const memberUserIds = [...new Set(members.map(({userId}) => userId))]
  const channelColumns = [
    'userId',
    'teamId',
    'orgId',
    'service',
    'integrationId',
    'connectionId',
    'channelId',
    'directChannelId',
    'channelName'
  ]
  const teamChannels = await db
    .selectFrom('NotificationChannel')
    .select(channelColumns)
    .where('teamId', 'in', linkTeamIds)
    .$castTo<ChannelRow>()
    .execute()
  const orgDefaults =
    memberUserIds.length === 0
      ? []
      : await db
          .selectFrom('NotificationChannel')
          .select(channelColumns)
          .where('orgId', 'in', linkOrgIds)
          .where('userId', 'in', memberUserIds)
          .where('service', 'is not', null)
          .$castTo<ChannelRow>()
          .execute()
  const preferences: PreferenceRow[] =
    memberUserIds.length === 0
      ? []
      : await db
          .selectFrom('NotificationPreference')
          .select(['userId', 'teamId', 'event', sql<NotificationWay[]>`"ways"::text[]`.as('ways')])
          .where('userId', 'in', memberUserIds)
          .where('event', 'in', Object.keys(DEFAULT_WAYS))
          .execute()

  for (const link of links) {
    const {teamId, orgId, providerId, channelId, webhookToken, events} = link
    const isMoved = teamChannels.some(
      (channel) =>
        channel.teamId === teamId &&
        channel.service === 'mattermost' &&
        channel.channelId === channelId
    )
    if (isMoved) continue
    const owner = members.find(
      (member) =>
        member.teamId === teamId &&
        !member.isNotificationMuted &&
        !teamChannels.some(
          (channel) =>
            channel.userId === member.userId &&
            channel.teamId === teamId &&
            (channel.service === 'mattermost' || channel.service === null)
        )
    )
    if (!owner) {
      unownedLinks.push({teamId, channelId})
      continue
    }
    const {userId} = owner

    // a team with a channel of its own stops following the organization's defaults, so the ones it followed stay as its own
    const hasOwnChannel = teamChannels.some(
      (channel) => channel.userId === userId && channel.teamId === teamId
    )
    const followedDefaults = hasOwnChannel
      ? []
      : orgDefaults.filter((channel) => channel.userId === userId && channel.orgId === orgId)
    const keptDefaults = followedDefaults.map((channel) => ({...channel, orgId: null, teamId}))
    if (keptDefaults.length > 0) {
      await db.insertInto('NotificationChannel').values(keptDefaults).execute()
      teamChannels.push(...keptDefaults)
    }

    const {id: integrationId} = await db
      .insertInto('Integration')
      .values({
        userId,
        providerId,
        service: 'mattermost',
        providerUserId: channelId,
        accessToken: webhookToken
      })
      .onConflict((oc) =>
        oc.constraint('Integration_login_unique').doUpdateSet((eb) => ({
          isActive: true,
          accessToken: eb.fn.coalesce('excluded.accessToken', 'Integration.accessToken')
        }))
      )
      .returning('id')
      .executeTakeFirstOrThrow()
    await db
      .insertInto('IntegrationAssignment')
      .values({integrationId, userId, service: 'mattermost', teamId})
      .onConflict((oc) => oc.constraint('IntegrationAssignment_team_unique').doNothing())
      .execute()
    const linkedChannel = {
      userId,
      teamId,
      orgId: null,
      service: 'mattermost',
      integrationId,
      connectionId: null,
      channelId,
      directChannelId: null,
      channelName: null
    }
    await db.insertInto('NotificationChannel').values(linkedChannel).execute()
    teamChannels.push(linkedChannel)

    const ownWays = (event: string, preferenceTeamId: string | null) =>
      preferences.find(
        (preference) =>
          preference.userId === userId &&
          preference.teamId === preferenceTeamId &&
          preference.event === event
      )?.ways
    for (const [event, defaultWays] of Object.entries(DEFAULT_WAYS)) {
      const ways = ownWays(event, teamId) ?? ownWays(event, null) ?? defaultWays
      const isOn = events.includes(event)
      if (ways.includes('mattermost') === isOn) continue
      const teamWays = isOn
        ? [...ways, 'mattermost' as const]
        : ways.filter((way) => way !== 'mattermost')
      await db
        .insertInto('NotificationPreference')
        .values({userId, teamId, event, ways: sql`${teamWays}::"NotificationWayEnum"[]`})
        .onConflict((oc) =>
          oc
            .constraint('NotificationPreference_userId_teamId_event_key')
            .doUpdateSet({ways: sql`${teamWays}::"NotificationWayEnum"[]`})
        )
        .execute()
    }
  }
  return unownedLinks
}

// The Mattermost plugin kept the channels it linked in TeamNotificationSettings, where they belonged to no one.
// A linked channel is now a login of whoever owns it, as any other chat tool's is. TeamNotificationSettings is left in place, unread
// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  const unownedLinks = await backfillMattermostChannelLinks(db)
  if (unownedLinks.length === 0) return
  console.log(
    `moveMattermostChannelLinksToLogins: every member who could own these links is muted or already posts to Mattermost for the team, so they stop posting: ${JSON.stringify(unownedLinks)}`
  )
}

// TeamNotificationSettings is untouched by up(), so what it wrote is disposable. Channels linked after this migration exist
// only as logins and are lost, while a team's own copies of its owner's defaults and the owner's choices are left as they are
// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  await db
    .deleteFrom('Integration')
    .where(
      'providerId',
      'in',
      db
        .selectFrom('IntegrationProvider')
        .select('id')
        .where('service', '=', 'mattermost')
        .where('authStrategy', '=', 'sharedSecret')
    )
    .execute()
}
