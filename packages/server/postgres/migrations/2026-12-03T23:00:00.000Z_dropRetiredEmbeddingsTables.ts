import {type Kysely, sql} from 'kysely'

export async function up(db: Kysely<any>): Promise<void> {
  await sql`DROP TABLE IF EXISTS "EmbeddingsPages_qwen3v2", "Embeddings_ember_1", "Embeddings_qwen3v2"`.execute(
    db
  )
}

export async function down(): Promise<void> {}
