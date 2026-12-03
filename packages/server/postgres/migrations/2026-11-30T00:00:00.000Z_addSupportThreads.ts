import {type Kysely, sql} from 'kysely'

export async function up(db: Kysely<any>): Promise<void> {
  const {rows} = await sql<{
    hasTables: boolean
  }>`SELECT to_regclass('"SupportThread"') IS NOT NULL AS "hasTables"`.execute(db)
  if (rows[0]?.hasTables) return

  await db.schema.createType('SupportThreadStatusEnum').asEnum(['open', 'resolved']).execute()
  await db.schema.createType('SupportMessageSourceEnum').asEnum(['app', 'email']).execute()

  await db.schema
    .createTable('SupportThread')
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('orgId', 'varchar(100)', (col) =>
      col.notNull().references('Organization.id').onDelete('cascade')
    )
    .addColumn('subject', 'varchar(255)', (col) => col.notNull())
    .addColumn('status', sql`"SupportThreadStatusEnum"`, (col) => col.notNull().defaultTo('open'))
    .addColumn('topic', 'varchar(100)')
    .addColumn('isStaffStarted', 'boolean', (col) => col.notNull().defaultTo(false))
    .addColumn('startedBy', 'varchar(100)', (col) => col.references('User.id').onDelete('set null'))
    .addColumn('resolvedBy', 'varchar(100)', (col) =>
      col.references('User.id').onDelete('set null')
    )
    .addColumn('createdAt', 'timestamptz', (col) => col.defaultTo(sql`now()`).notNull())
    .addColumn('updatedAt', 'timestamptz', (col) => col.defaultTo(sql`now()`).notNull())
    .addColumn('lastMessageAt', 'timestamptz', (col) => col.defaultTo(sql`now()`).notNull())
    .addColumn('resolvedAt', 'timestamptz')
    .execute()

  await db.schema
    .createTable('SupportThreadMember')
    .addColumn('threadId', 'integer', (col) =>
      col.notNull().references('SupportThread.id').onDelete('cascade')
    )
    .addColumn('userId', 'varchar(100)', (col) =>
      col.notNull().references('User.id').onDelete('cascade')
    )
    .addColumn('isStaff', 'boolean', (col) => col.notNull().defaultTo(false))
    .addColumn('lastSeenAt', 'timestamptz')
    .addColumn('createdAt', 'timestamptz', (col) => col.defaultTo(sql`now()`).notNull())
    .addColumn('updatedAt', 'timestamptz', (col) => col.defaultTo(sql`now()`).notNull())
    .addPrimaryKeyConstraint('SupportThreadMember_pkey', ['threadId', 'userId'])
    .execute()

  await db.schema
    .createTable('SupportMessage')
    .addColumn('id', 'serial', (col) => col.primaryKey())
    .addColumn('threadId', 'integer', (col) =>
      col.notNull().references('SupportThread.id').onDelete('cascade')
    )
    .addColumn('createdBy', 'varchar(100)', (col) => col.references('User.id').onDelete('set null'))
    .addColumn('content', 'jsonb', (col) => col.notNull())
    .addColumn('plaintextContent', 'varchar(2000)', (col) => col.notNull())
    .addColumn('isInternal', 'boolean', (col) => col.notNull().defaultTo(false))
    .addColumn('source', sql`"SupportMessageSourceEnum"`, (col) => col.notNull().defaultTo('app'))
    .addColumn('emailMessageId', 'varchar(255)', (col) => col.unique())
    .addColumn('createdAt', 'timestamptz', (col) =>
      col.defaultTo(sql`date_trunc('milliseconds', clock_timestamp())`).notNull()
    )
    .addColumn('updatedAt', 'timestamptz', (col) => col.defaultTo(sql`now()`).notNull())
    .execute()

  for (const table of ['SupportThread', 'SupportThreadMember', 'SupportMessage']) {
    await sql`
      CREATE TRIGGER ${sql.id(`update_${table}_updatedAt`)}
      BEFORE UPDATE ON ${sql.table(table)}
      FOR EACH ROW
      EXECUTE FUNCTION "set_updatedAt"();
    `.execute(db)
  }

  await sql`CREATE INDEX "idx_SupportThread_status_lastMessageAt" ON "SupportThread" ("status", "lastMessageAt" DESC)`.execute(
    db
  )
  await db.schema
    .createIndex('idx_SupportThreadMember_userId')
    .on('SupportThreadMember')
    .column('userId')
    .execute()
  await db.schema
    .createIndex('idx_SupportMessage_threadId_createdAt')
    .on('SupportMessage')
    .columns(['threadId', 'createdAt'])
    .execute()
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropIndex('idx_SupportMessage_threadId_createdAt').ifExists().execute()
  await db.schema.dropIndex('idx_SupportThreadMember_userId').ifExists().execute()
  await db.schema.dropIndex('idx_SupportThread_status_lastMessageAt').ifExists().execute()
  await db.schema.dropTable('SupportMessage').ifExists().execute()
  await db.schema.dropTable('SupportThreadMember').ifExists().execute()
  await db.schema.dropTable('SupportThread').ifExists().execute()
  await db.schema.dropType('SupportMessageSourceEnum').ifExists().execute()
  await db.schema.dropType('SupportThreadStatusEnum').ifExists().execute()
}
