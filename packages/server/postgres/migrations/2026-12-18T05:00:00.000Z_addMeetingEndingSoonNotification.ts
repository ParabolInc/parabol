import {type Kysely, sql} from 'kysely'

export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    ALTER TYPE public."NotificationTypeEnum" ADD VALUE IF NOT EXISTS 'MEETING_ENDING_SOON';
    ALTER TYPE public."NotificationEventEnum" ADD VALUE IF NOT EXISTS 'MEETING_ENDING_SOON';
    ALTER TABLE public."Notification" ADD COLUMN IF NOT EXISTS "meetingCount" integer;
  `.execute(db)
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`
    DELETE FROM public."Notification" WHERE type = 'MEETING_ENDING_SOON';
    DELETE FROM public."NotificationPreference" WHERE event = 'MEETING_ENDING_SOON';
    ALTER TABLE public."Notification" DROP COLUMN IF EXISTS "meetingCount";
  `.execute(db)
}
