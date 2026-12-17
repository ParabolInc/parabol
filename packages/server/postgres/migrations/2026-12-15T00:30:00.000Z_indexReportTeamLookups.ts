import {type Kysely, type RawBuilder, sql} from 'kysely'
import type {MigrationConfig} from 'kysely/migration'

// CREATE INDEX CONCURRENTLY keeps the table writable while the index builds, and pg forbids it in a transaction.
// A build that fails leaves an invalid index behind, so it is dropped first and the migration can run again
export const config: MigrationConfig = {transaction: false}

const createIndexConcurrently = async (
  db: Kysely<any>,
  name: string,
  table: string,
  columns: string[],
  where?: RawBuilder<unknown>
) => {
  await sql`DROP INDEX CONCURRENTLY IF EXISTS ${sql.id(name)}`.execute(db)
  await sql`CREATE INDEX CONCURRENTLY ${sql.id(name)} ON ${sql.id(table)} (${sql.join(columns.map((column) => sql.id(column)))}) ${where ? sql`WHERE ${where}` : sql``}`.execute(
    db
  )
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Reports count who was on a team at a past date, removed members included. The old index held only current
  // members, so each of those counts read the whole table
  await createIndexConcurrently(db, 'idx_TeamMember_teamId_isNotRemoved', 'TeamMember', [
    'teamId',
    'isNotRemoved'
  ])
  // the new index leads with teamId and holds isNotRemoved, so it serves every lookup the old one did
  await sql`DROP INDEX CONCURRENTLY IF EXISTS "idx_TeamMember_teamId"`.execute(db)
  // A team counts as having met when a meeting started or ended in the period. Without this, finding the ones that
  // ended in it meant reading every meeting the team ever held
  await createIndexConcurrently(
    db,
    'idx_NewMeeting_teamId_endedAt',
    'NewMeeting',
    ['teamId', 'endedAt'],
    sql`"endedAt" IS NOT NULL`
  )
  // Team Health checks are a sliver of a team's meetings, and their history is read on its own
  await createIndexConcurrently(
    db,
    'idx_NewMeeting_teamId_teamHealth',
    'NewMeeting',
    ['teamId', 'endedAt'],
    sql`"meetingType" = 'teamHealth'`
  )
}

export async function down(db: Kysely<any>): Promise<void> {
  await createIndexConcurrently(
    db,
    'idx_TeamMember_teamId',
    'TeamMember',
    ['teamId'],
    sql`"isNotRemoved" = true`
  )
  await sql`DROP INDEX CONCURRENTLY IF EXISTS "idx_TeamMember_teamId_isNotRemoved"`.execute(db)
  await sql`DROP INDEX CONCURRENTLY IF EXISTS "idx_NewMeeting_teamId_endedAt"`.execute(db)
  await sql`DROP INDEX CONCURRENTLY IF EXISTS "idx_NewMeeting_teamId_teamHealth"`.execute(db)
}
