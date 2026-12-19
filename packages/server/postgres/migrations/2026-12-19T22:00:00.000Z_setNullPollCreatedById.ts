import {type Kysely, sql} from 'kysely'

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    ALTER TABLE "Poll"
      ALTER COLUMN "createdById" DROP NOT NULL,
      DROP CONSTRAINT IF EXISTS "Poll_createdById_fkey",
      ADD CONSTRAINT "Poll_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL
  `.execute(db)
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  await sql`DELETE FROM "Poll" WHERE "createdById" IS NULL`.execute(db)
  await sql`
    ALTER TABLE "Poll"
      ALTER COLUMN "createdById" SET NOT NULL,
      DROP CONSTRAINT IF EXISTS "Poll_createdById_fkey",
      ADD CONSTRAINT "Poll_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id")
  `.execute(db)
}
