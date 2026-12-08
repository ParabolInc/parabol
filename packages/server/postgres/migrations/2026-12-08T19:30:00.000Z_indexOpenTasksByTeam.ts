import {type Kysely, sql} from 'kysely'
import type {MigrationConfig} from 'kysely/migration'

// CREATE INDEX CONCURRENTLY keeps Task writable while the index builds, and pg forbids it in a transaction.
// A build that fails leaves an invalid index behind, so it is dropped first and the migration can run again
export const config: MigrationConfig = {transaction: false}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  await sql`DROP INDEX CONCURRENTLY IF EXISTS "idx_Task_teamId_open"`.execute(db)
  // A team's task list reads only its open tasks, but the teamId indexes also led it through every task the team archived
  await sql`CREATE INDEX CONCURRENTLY "idx_Task_teamId_open" ON "Task" ("teamId") WHERE 'archived' != ALL(tags)`.execute(
    db
  )
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`DROP INDEX CONCURRENTLY IF EXISTS "idx_Task_teamId_open"`.execute(db)
}
