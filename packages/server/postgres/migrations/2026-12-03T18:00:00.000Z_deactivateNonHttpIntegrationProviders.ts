import type {Kysely} from 'kysely'

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // the URL scalar used to accept any value that contained an http(s) address, like javascript:…//https://…,
  // and the GitLab and Linear sign-in popups open the saved address
  const nonHttpProviders = db
    .selectFrom('IntegrationProvider')
    .select('id')
    .where('serverBaseUrl', '!~*', '^\\s*https?://')
  await db
    .updateTable('TeamMemberIntegrationAuth')
    .set({isActive: false})
    .where('providerId', 'in', nonHttpProviders)
    .where('isActive', '=', true)
    .execute()
  await db
    .updateTable('IntegrationProvider')
    .set({isActive: false})
    .where('id', 'in', nonHttpProviders)
    .where('isActive', '=', true)
    .execute()
}

// nothing records which providers were active, and none of them could be used safely
export async function down(): Promise<void> {}
