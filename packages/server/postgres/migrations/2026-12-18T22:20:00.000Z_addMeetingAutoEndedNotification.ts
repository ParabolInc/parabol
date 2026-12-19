import {type Kysely, sql} from 'kysely'

export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    ALTER TYPE public."NotificationTypeEnum" ADD VALUE IF NOT EXISTS 'MEETING_AUTO_ENDED';
  `.execute(db)
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`
    DELETE FROM public."Notification" WHERE type = 'MEETING_AUTO_ENDED';
  `.execute(db)
}
