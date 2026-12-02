import {type Kysely, sql} from 'kysely'

export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    ALTER TABLE "NewMeeting"
    ADD COLUMN IF NOT EXISTS "teamHealthMeetingId" varchar(100) REFERENCES "NewMeeting"("id") ON DELETE SET NULL
  `.execute(db)
  // deleting a meeting looks up the retros that show it
  await sql`
    CREATE INDEX IF NOT EXISTS "idx_NewMeeting_teamHealthMeetingId" ON "NewMeeting"("teamHealthMeetingId")
    WHERE "teamHealthMeetingId" IS NOT NULL
  `.execute(db)
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`ALTER TABLE "NewMeeting" DROP COLUMN IF EXISTS "teamHealthMeetingId"`.execute(db)
}
