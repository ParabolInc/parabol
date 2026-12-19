import {type Kysely, sql} from 'kysely'

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    ALTER TABLE "Poll"
      ADD COLUMN IF NOT EXISTS "closedById" varchar(100) REFERENCES "User"("id") ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS "allowMultiple" boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS "isAnonymous" boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS "hideResults" boolean NOT NULL DEFAULT false
  `.execute(db)
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  await sql`
    ALTER TABLE "Poll"
      DROP COLUMN IF EXISTS "hideResults",
      DROP COLUMN IF EXISTS "isAnonymous",
      DROP COLUMN IF EXISTS "allowMultiple",
      DROP COLUMN IF EXISTS "closedById"
  `.execute(db)
}
