import {type Kysely, sql} from 'kysely'

export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    ALTER TABLE "Poll"
      ADD COLUMN IF NOT EXISTS "closedById" varchar(100) REFERENCES "User"("id") ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS "allowMultiple" boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS "isAnonymous" boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS "hideResults" boolean NOT NULL DEFAULT false,
      ALTER COLUMN "title" SET NOT NULL,
      ALTER COLUMN "createdById" DROP NOT NULL,
      DROP CONSTRAINT IF EXISTS "Poll_createdById_fkey",
      ADD CONSTRAINT "Poll_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL
  `.execute(db)
  await sql`ALTER TABLE "PollOption" ALTER COLUMN "title" SET NOT NULL`.execute(db)
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`UPDATE "Poll" SET "createdById" = 'aGhostUser' WHERE "createdById" IS NULL`.execute(db)
  await sql`ALTER TABLE "PollOption" ALTER COLUMN "title" DROP NOT NULL`.execute(db)
  await sql`
    ALTER TABLE "Poll"
      DROP CONSTRAINT IF EXISTS "Poll_createdById_fkey",
      ADD CONSTRAINT "Poll_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id"),
      ALTER COLUMN "createdById" SET NOT NULL,
      ALTER COLUMN "title" DROP NOT NULL,
      DROP COLUMN IF EXISTS "hideResults",
      DROP COLUMN IF EXISTS "isAnonymous",
      DROP COLUMN IF EXISTS "allowMultiple",
      DROP COLUMN IF EXISTS "closedById"
  `.execute(db)
}
