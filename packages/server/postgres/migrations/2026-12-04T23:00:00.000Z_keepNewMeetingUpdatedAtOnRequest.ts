import {type Kysely, sql} from 'kysely'

export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    CREATE OR REPLACE FUNCTION "set_NewMeeting_updatedAt"() RETURNS trigger AS $$
    BEGIN
      IF current_setting('parabol.keep_updated_at', true) = 'on' THEN
        NEW."updatedAt" = OLD."updatedAt";
      ELSE
        NEW."updatedAt" = now();
      END IF;
      RETURN NEW;
    END
    $$ LANGUAGE plpgsql;

    DROP TRIGGER IF EXISTS "update_NewMeeting_updatedAt" ON "NewMeeting";
    CREATE TRIGGER "update_NewMeeting_updatedAt" BEFORE UPDATE ON "NewMeeting"
      FOR EACH ROW EXECUTE FUNCTION "set_NewMeeting_updatedAt"();
  `.execute(db)
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`
    DROP TRIGGER IF EXISTS "update_NewMeeting_updatedAt" ON "NewMeeting";
    CREATE TRIGGER "update_NewMeeting_updatedAt" BEFORE UPDATE ON "NewMeeting"
      FOR EACH ROW EXECUTE FUNCTION "set_updatedAt"();
    DROP FUNCTION IF EXISTS "set_NewMeeting_updatedAt"();
  `.execute(db)
}
