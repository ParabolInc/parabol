import {type Kysely, type RawBuilder, sql} from 'kysely'
import type {MigrationConfig} from 'kysely/migration'

// CREATE INDEX CONCURRENTLY keeps Notification writable while the index builds, and pg forbids it in a transaction.
export const config: MigrationConfig = {transaction: false}

const isIndexValid = async (db: Kysely<any>, name: string) => {
  const {rows} = await sql<{indisvalid: boolean}>`
    SELECT indisvalid FROM pg_index WHERE indexrelid = to_regclass(${`"${name}"`})`.execute(db)
  return rows[0]?.indisvalid === true
}

const createIndexConcurrently = async (
  db: Kysely<any>,
  name: string,
  columns: string[],
  where?: RawBuilder<unknown>
) => {
  if (await isIndexValid(db, name)) return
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

  if (!(await isIndexValid(db, 'idx_Notification_userId_createdAt'))) {
    throw new Error(
      'idx_Notification_userId_createdAt is not valid; keeping idx_Notification_userId'
    )
  }

  await db.connection().execute(async (conn) => {
    await sql`SET lock_timeout = '3s'`.execute(conn)
    try {
      await sql`DROP INDEX CONCURRENTLY IF EXISTS "idx_Notification_userId"`.execute(conn)
    } finally {
      await sql`RESET lock_timeout`.execute(conn)
    }
  })
}

export async function down(db: Kysely<any>): Promise<void> {
  await createIndexConcurrently(db, 'idx_Notification_userId', ['userId'])
  await sql`DROP INDEX CONCURRENTLY IF EXISTS "idx_Notification_userId_createdAt"`.execute(db)
  await sql`DROP INDEX CONCURRENTLY IF EXISTS "idx_Notification_userId_unread"`.execute(db)
  await sql`DROP INDEX CONCURRENTLY IF EXISTS "idx_Notification_pageId"`.execute(db)
}
