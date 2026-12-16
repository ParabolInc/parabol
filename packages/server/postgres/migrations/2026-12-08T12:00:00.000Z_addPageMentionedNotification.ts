import {type Kysely, sql} from 'kysely'

export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    ALTER TYPE public."NotificationTypeEnum" ADD VALUE IF NOT EXISTS 'PAGE_MENTIONED';
  `.execute(db)
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`
    DELETE FROM public."Notification" WHERE type = 'PAGE_MENTIONED';
  `.execute(db)
}
