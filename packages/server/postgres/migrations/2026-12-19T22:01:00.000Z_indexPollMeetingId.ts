import {type Kysely, sql} from 'kysely'
import type {MigrationConfig} from 'kysely/migration'

// PostgreSQL requires concurrent index builds to run outside a transaction.
export const config: MigrationConfig = {transaction: false}

export async function up(db: Kysely<any>): Promise<void> {
  // A failed build can leave an invalid index behind.
  await sql`DROP INDEX CONCURRENTLY IF EXISTS "idx_Poll_meetingId"`.execute(db)
  await sql`CREATE INDEX CONCURRENTLY "idx_Poll_meetingId" ON "Poll" ("meetingId")`.execute(db)
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`DROP INDEX CONCURRENTLY IF EXISTS "idx_Poll_meetingId"`.execute(db)
}
