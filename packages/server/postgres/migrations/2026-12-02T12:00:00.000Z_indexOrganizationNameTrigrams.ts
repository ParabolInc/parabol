import {type Kysely, sql} from 'kysely'
import type {MigrationConfig} from 'kysely/migration'

// CREATE INDEX CONCURRENTLY keeps Organization writable while the index builds, and pg forbids it in a transaction.
// A build that fails leaves an invalid index behind, so it is dropped first and the migration can run again
export const config: MigrationConfig = {transaction: false}

const createIndexConcurrently = async (db: Kysely<any>, name: string) => {
  await sql`DROP INDEX CONCURRENTLY IF EXISTS ${sql.id(name)}`.execute(db)
  await sql`CREATE INDEX CONCURRENTLY ${sql.id(name)} ON "Organization" USING gin (lower(name) gin_trgm_ops)`.execute(
    db
  )
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  await createIndexConcurrently(db, 'idx_Organization_name_trgm')
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`DROP INDEX CONCURRENTLY IF EXISTS "idx_Organization_name_trgm"`.execute(db)
}
