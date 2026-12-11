import {type Kysely, sql} from 'kysely'

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Teams lost their lead when a lead joined their own team again, or when earlier removals skipped the handoff.
  // The oldest member takes over, as removeTeamMembers picks a successor
  await sql`
    UPDATE "TeamMember" SET "isLead" = TRUE
    WHERE "id" IN (
      SELECT DISTINCT ON (member."teamId") member."id"
      FROM "TeamMember" member
      WHERE member."isNotRemoved" = TRUE
        AND NOT EXISTS (
          SELECT 1 FROM "TeamMember" lead
          WHERE lead."teamId" = member."teamId" AND lead."isNotRemoved" = TRUE AND lead."isLead" = TRUE
        )
      ORDER BY member."teamId", member."createdAt"
    )
  `.execute(db)
}

export async function down(): Promise<void> {}
