import {type Kysely, sql} from 'kysely'

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable('WhatsNewEntry')
    .ifNotExists()
    .addColumn('id', 'varchar(100)', (col) => col.primaryKey())
    .addColumn('deliveredAt', 'timestamptz', (col) => col.notNull().defaultTo(sql`now()`))
    .execute()
  await db.schema
    .createTable('WhatsNewRead')
    .ifNotExists()
    .addColumn('userId', 'varchar(100)', (col) =>
      col.notNull().references('User.id').onDelete('cascade')
    )
    .addColumn('entryId', 'varchar(100)', (col) =>
      col.notNull().references('WhatsNewEntry.id').onDelete('cascade')
    )
    .addColumn('readAt', 'timestamptz', (col) => col.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint('WhatsNewRead_pkey', ['userId', 'entryId'])
    .execute()
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable('WhatsNewRead').ifExists().execute()
  await db.schema.dropTable('WhatsNewEntry').ifExists().execute()
}
