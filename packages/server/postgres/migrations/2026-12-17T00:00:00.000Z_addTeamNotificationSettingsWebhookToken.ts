import {type Kysely, sql} from 'kysely'

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    ALTER TABLE "TeamNotificationSettings"
      ADD COLUMN IF NOT EXISTS "webhookToken" varchar(255),
      ADD COLUMN IF NOT EXISTS "serverBaseUrl" varchar(2056)
  `.execute(db)
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  await sql`
    ALTER TABLE "TeamNotificationSettings"
      DROP COLUMN IF EXISTS "serverBaseUrl",
      DROP COLUMN IF EXISTS "webhookToken"
  `.execute(db)
}
