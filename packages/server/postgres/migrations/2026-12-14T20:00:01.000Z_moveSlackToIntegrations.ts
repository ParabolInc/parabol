import {type Kysely, sql} from 'kysely'

const limitToUsers = (userIds: string[] | undefined) => (userIdColumn: string) =>
  userIds ? sql`AND ${sql.ref(userIdColumn)} = ANY(${userIds}::text[])` : sql``

/**
 * Turns each Slack workspace a user connected into one login, keeps the teams it was connected from,
 * and points every Slack channel at the login it posts with so that every delivery stays as it was.
 * userIds limits it to those users, which only a test needs
 */
export const backfillSlackLogins = async (
  db: Kysely<any>,
  slackProviderId: number,
  userIds?: string[]
) => {
  if (userIds?.length === 0) return
  const ofUsers = limitToUsers(userIds)

  // A workspace gave one bot token however many teams it was connected from, so its freshest connected row is the login.
  // A workspace with no connected row keeps a login without a token, so reports can count past connections
  await sql`
    INSERT INTO "Integration" (
      "createdAt", "updatedAt", "userId", "providerId", "service", "providerUserId", "accountName", "isActive", "accessToken", "meta"
    )
    SELECT DISTINCT ON ("userId", "slackTeamId")
      min("createdAt") OVER (PARTITION BY "userId", "slackTeamId"),
      "updatedAt", "userId", ${slackProviderId}, 'slack', "slackTeamId", nullif(left("slackUserName", 255), ''),
      "isActive" AND "botAccessToken" IS NOT NULL,
      CASE WHEN "isActive" THEN "botAccessToken" END,
      jsonb_build_object('slackTeamName', "slackTeamName", 'slackUserId', "slackUserId", 'botUserId', "botUserId")
    FROM "SlackAuth"
    WHERE TRUE ${ofUsers('SlackAuth.userId')}
    ORDER BY "userId", "slackTeamId", ("isActive" AND "botAccessToken" IS NOT NULL) DESC, "updatedAt" DESC, "id" DESC
    ON CONFLICT DO NOTHING
  `.execute(db)

  // A connected row keeps its team. A workspace that is no longer connected keeps every team it was on, for the reports
  await sql`
    INSERT INTO "IntegrationAssignment" ("integrationId", "userId", "service", "teamId")
    SELECT "Integration"."id", "SlackAuth"."userId", 'slack', "SlackAuth"."teamId"
    FROM "SlackAuth"
    JOIN "Team" ON "Team"."id" = "SlackAuth"."teamId"
    JOIN "Integration"
      ON "Integration"."userId" = "SlackAuth"."userId"
      AND "Integration"."providerId" = ${slackProviderId}
      AND "Integration"."providerUserId" = "SlackAuth"."slackTeamId"
    WHERE (("SlackAuth"."isActive" AND "SlackAuth"."botAccessToken" IS NOT NULL) OR NOT "Integration"."isActive")
      ${ofUsers('SlackAuth.userId')}
    ON CONFLICT DO NOTHING
  `.execute(db)

  await sql`
    UPDATE "NotificationChannel" SET "integrationId" = "Integration"."id"
    FROM "Integration"
    WHERE "NotificationChannel"."service" = 'slack'
      AND "Integration"."userId" = "NotificationChannel"."userId"
      AND "Integration"."providerId" = ${slackProviderId}
      AND "Integration"."providerUserId" = "NotificationChannel"."connectionId"
      ${ofUsers('NotificationChannel.userId')}
  `.execute(db)
}

/**
 * Gives a webhook chosen as a channel by someone who never turned it on themselves a login of their own to post through,
 * and points every webhook channel at its login. userIds limits it to those users, which only a test needs
 */
export const backfillWebhookLogins = async (db: Kysely<any>, userIds?: string[]) => {
  if (userIds?.length === 0) return
  const ofUsers = limitToUsers(userIds)

  await sql`
    INSERT INTO "Integration" ("userId", "providerId", "service")
    SELECT DISTINCT "NotificationChannel"."userId", "IntegrationProvider"."id", "IntegrationProvider"."service"
    FROM "NotificationChannel"
    JOIN "IntegrationProvider" ON "IntegrationProvider"."id"::text = "NotificationChannel"."connectionId"
    WHERE "NotificationChannel"."service" IN ('mattermost', 'msTeams')
      AND "IntegrationProvider"."authStrategy" = 'webhook'
      AND "IntegrationProvider"."isActive"
      ${ofUsers('NotificationChannel.userId')}
    ON CONFLICT DO NOTHING
  `.execute(db)

  await sql`
    UPDATE "NotificationChannel" SET "integrationId" = "Integration"."id"
    FROM "Integration"
    WHERE "NotificationChannel"."service" IN ('mattermost', 'msTeams')
      AND "Integration"."userId" = "NotificationChannel"."userId"
      AND "Integration"."providerId"::text = "NotificationChannel"."connectionId"
      ${ofUsers('NotificationChannel.userId')}
  `.execute(db)
}

// Slack kept its connections in SlackAuth, one row per team, and a channel named its workspace or its webhook's provider.
// A Slack workspace is now a login like any other integration's, and a channel names the login it posts with.
// SlackAuth and NotificationChannel.connectionId are left in place, unread
// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    ALTER TABLE "NotificationChannel"
      ADD COLUMN IF NOT EXISTS "integrationId" INT REFERENCES "Integration"("id") ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS "idx_NotificationChannel_integrationId" ON "NotificationChannel" ("integrationId");
  `.execute(db)

  await backfillWebhookLogins(db)

  // An instance nobody ever connected Slack on gets no provider: primeIntegrations makes one when it is given credentials
  const slackAuthCheck = await sql<{hasSlackAuth: boolean}>`
    SELECT EXISTS (SELECT 1 FROM "SlackAuth") AS "hasSlackAuth"
  `.execute(db)
  if (!slackAuthCheck.rows[0]?.hasSlackAuth) return

  // Created inactive and without credentials so the logins have a provider to point at.
  // primeIntegrations fills in the client id and secret from the environment and activates it
  const {id: slackProviderId} = await db
    .insertInto('IntegrationProvider')
    .values({
      service: 'slack',
      authStrategy: 'oauth2',
      scope: 'global',
      serverBaseUrl: 'https://slack.com',
      isActive: false
    })
    .onConflict((oc) =>
      oc
        .columns(['orgId', 'teamId', 'service', 'authStrategy'])
        .doUpdateSet({service: sql`excluded.service`})
    )
    .returning('id')
    .executeTakeFirstOrThrow()

  await backfillSlackLogins(db, slackProviderId)
}

// SlackAuth and connectionId are untouched by up(), so what it wrote is disposable.
// Workspaces connected after this migration exist only as logins and are lost
export async function down(db: Kysely<any>): Promise<void> {
  await sql`
    DROP INDEX IF EXISTS "idx_NotificationChannel_integrationId";
    ALTER TABLE "NotificationChannel" DROP COLUMN IF EXISTS "integrationId";
  `.execute(db)
  await db.deleteFrom('Integration').where('service', '=', 'slack').execute()
  await db
    .deleteFrom('IntegrationProvider')
    .where('service', '=', 'slack')
    .where('scope', '=', 'global')
    .execute()
}
