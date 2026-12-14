import {type Kysely, sql} from 'kysely'

// Its own migration because pg forbids using an enum value in the transaction that added it,
// and moveSlackToIntegrations, which runs next, stores it
// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  await sql`ALTER TYPE public."IntegrationProviderServiceEnum" ADD VALUE IF NOT EXISTS 'slack'`.execute(
    db
  )
}

// no-op: postgres can't drop a single enum value without rebuilding the type
export async function down(_db: Kysely<any>): Promise<void> {}
