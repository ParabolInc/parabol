import {type Kysely, type RawBuilder, sql} from 'kysely'
import type {MigrationConfig} from 'kysely/migration'

// CREATE INDEX CONCURRENTLY keeps Notification writable while the index builds, and pg forbids it in a transaction.
// A build that fails leaves an invalid index behind, so it is dropped first and the migration can run again
export const config: MigrationConfig = {transaction: false}

const createIndexConcurrently = async (
  db: Kysely<any>,
  name: string,
  columns: string[],
  where?: RawBuilder<unknown>
) => {
  await sql`DROP INDEX CONCURRENTLY IF EXISTS ${sql.id(name)}`.execute(db)
  await sql`CREATE INDEX CONCURRENTLY ${sql.id(name)} ON "Notification" (${sql.join(columns.map((column) => sql.id(column)))}) ${where ? sql`WHERE ${where}` : sql``}`.execute(
    db
  )
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  await createIndexConcurrently(db, 'idx_Notification_userId_createdAt', ['userId', 'createdAt'])
  await createIndexConcurrently(
    db,
    'idx_Notification_userId_unread',
    ['userId'],
    sql`"status" = 'UNREAD'`
  )
  await createIndexConcurrently(
    db,
    'idx_Notification_pageId',
    ['pageId'],
    sql`"pageId" IS NOT NULL`
  )
  // the new index leads with userId, so it serves every lookup the old one did
  await sql`DROP INDEX CONCURRENTLY IF EXISTS "idx_Notification_userId"`.execute(db)
}

export async function down(db: Kysely<any>): Promise<void> {
  await createIndexConcurrently(db, 'idx_Notification_userId', ['userId'])
  await sql`DROP INDEX CONCURRENTLY IF EXISTS "idx_Notification_userId_createdAt"`.execute(db)
  await sql`DROP INDEX CONCURRENTLY IF EXISTS "idx_Notification_userId_unread"`.execute(db)
  await sql`DROP INDEX CONCURRENTLY IF EXISTS "idx_Notification_pageId"`.execute(db)
}
