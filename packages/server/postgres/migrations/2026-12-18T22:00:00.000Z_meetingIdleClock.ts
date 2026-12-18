import {type Kysely, sql} from 'kysely'
import type {MigrationConfig} from 'kysely/migration'

// CREATE INDEX CONCURRENTLY keeps NewMeeting writable while the index builds, and pg forbids it in a transaction.
// A build that fails leaves an invalid index behind, so it is dropped first and the migration can run again
export const config: MigrationConfig = {transaction: false}

export async function up(db: Kysely<any>): Promise<void> {
  // autoEndsAt stays NULL for every row: it is set only when the sweep marks a meeting,
  // so the first sweep marks the whole backlog and gives every meeting its full grace period
  await sql`
    ALTER TABLE "NewMeeting"
      ADD COLUMN IF NOT EXISTS "lastActivityAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
      ADD COLUMN IF NOT EXISTS "autoEndsAt" timestamptz
  `.execute(db)
  // The update sets updatedAt, so a rerun that backfilled again would restart every clock.
  // The rows still holding the column default are the only ones left to backfill
  await sql`
    UPDATE "NewMeeting" SET "lastActivityAt" = "updatedAt"
    WHERE "endedAt" IS NULL AND "lastActivityAt" > "updatedAt"
  `.execute(db)
  await sql`DROP INDEX CONCURRENTLY IF EXISTS "idx_NewMeeting_idleClock_open"`.execute(db)
  await sql`CREATE INDEX CONCURRENTLY "idx_NewMeeting_idleClock_open" ON "NewMeeting" ("lastActivityAt", "autoEndsAt") WHERE "endedAt" IS NULL`.execute(
    db
  )
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`DROP INDEX CONCURRENTLY IF EXISTS "idx_NewMeeting_idleClock_open"`.execute(db)
  await sql`
    ALTER TABLE "NewMeeting"
      DROP COLUMN IF EXISTS "autoEndsAt",
      DROP COLUMN IF EXISTS "lastActivityAt"
  `.execute(db)
}
