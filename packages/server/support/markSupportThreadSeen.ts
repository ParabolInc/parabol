import {type Kysely, sql} from 'kysely'
import type {DB} from '../postgres/types/pg'

export default async function markSupportThreadSeen(
  db: Kysely<DB>,
  threadId: number,
  userId: string,
  seenAt: Date
): Promise<void> {
  await db
    .updateTable('SupportThreadMember')
    .set({lastSeenAt: sql<Date>`GREATEST(COALESCE("lastSeenAt", ${seenAt}), ${seenAt})`})
    .where('threadId', '=', threadId)
    .where('userId', '=', userId)
    .execute()
}
