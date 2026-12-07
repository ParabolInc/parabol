import type {Kysely} from 'kysely'
import type {MigrationConfig} from 'kysely/migration'

// each batch commits on its own, so no lock outlives its batch
export const config: MigrationConfig = {transaction: false}

const RETIRED_NOTIFICATION_TYPES = ['MENTIONED', 'TEAMS_LIMIT_REMINDER', 'TEAMS_LIMIT_EXCEEDED']
const BATCH_SIZE = 1000

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  while (true) {
    const {numDeletedRows} = await db
      .deleteFrom('Notification')
      .where('id', 'in', (eb) =>
        eb
          .selectFrom('Notification')
          .select('id')
          .where('type', 'in', RETIRED_NOTIFICATION_TYPES)
          .limit(BATCH_SIZE)
      )
      .executeTakeFirst()
    if (numDeletedRows < BigInt(BATCH_SIZE)) break
  }
}

// deleted notifications are not kept, so down restores none
export async function down(): Promise<void> {}
