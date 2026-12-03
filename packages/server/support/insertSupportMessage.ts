import {GraphQLError} from 'graphql'
import {sql, type Transaction} from 'kysely'
import ms from 'ms'
import type {DB} from '../postgres/types/pg'
import insertSupportThreadMembers from './insertSupportThreadMembers'
import markSupportThreadSeen from './markSupportThreadSeen'
import type {ParsedSupportMessage} from './parseSupportMessageContent'
import supportThreadReopenFields from './supportThreadReopenFields'

export const SUPPORT_REPLAY_WINDOW = ms('2m')

export const SUPPORT_PLAINTEXT_CONTENT_LIMIT = 2000

export interface NewSupportMessage extends ParsedSupportMessage {
  threadId: number
  authorId: string
  isStaffAuthor: boolean
  isInternal: boolean
}

export default async function insertSupportMessage(
  trx: Transaction<DB>,
  message: NewSupportMessage
): Promise<{messageId: number; isReplay: boolean}> {
  const {threadId, authorId, isStaffAuthor, isInternal, content} = message
  const plaintextContent = message.plaintextContent.slice(0, SUPPORT_PLAINTEXT_CONTENT_LIMIT)

  // lock in its own statement, so the replay check below sees a send that committed while this one waited
  const lockedThread = await trx
    .selectFrom('SupportThread')
    .select('id')
    .where('id', '=', threadId)
    .forUpdate()
    .executeTakeFirst()
  if (!lockedThread) {
    throw new GraphQLError('Support thread not found', {extensions: {code: 'NOT_FOUND'}})
  }

  const replayedMessage = await trx
    .selectFrom('SupportMessage')
    .select('id')
    .where('threadId', '=', threadId)
    .where(
      'createdAt',
      '>',
      sql<Date>`now() - make_interval(secs => ${SUPPORT_REPLAY_WINDOW / 1000})`
    )
    .where('createdBy', '=', authorId)
    .where('isInternal', '=', isInternal)
    .where('plaintextContent', '=', plaintextContent)
    .where('content', '=', content)
    .where(({not, exists, selectFrom}) =>
      not(
        exists(
          selectFrom('SupportMessage as laterMessage')
            .select('laterMessage.id')
            .whereRef('laterMessage.threadId', '=', 'SupportMessage.threadId')
            .whereRef('laterMessage.createdAt', '>', 'SupportMessage.createdAt')
            .where('laterMessage.createdBy', 'is distinct from', authorId)
            .where('laterMessage.isInternal', '=', false)
        )
      )
    )
    .orderBy('createdAt', 'desc')
    .executeTakeFirst()
  if (replayedMessage) return {messageId: replayedMessage.id, isReplay: true}

  const {id, createdAt} = await trx
    .insertInto('SupportMessage')
    .values({threadId, createdBy: authorId, content, plaintextContent, isInternal})
    .returning(['id', 'createdAt'])
    .executeTakeFirstOrThrow()

  if (!isInternal) {
    await trx
      .updateTable('SupportThread')
      .set(
        isStaffAuthor
          ? {lastMessageAt: createdAt}
          : {lastMessageAt: createdAt, ...supportThreadReopenFields}
      )
      .where('id', '=', threadId)
      .execute()
  }

  if (isStaffAuthor) {
    await insertSupportThreadMembers(trx, threadId, [{userId: authorId, isStaff: true}])
  }
  await markSupportThreadSeen(trx, threadId, authorId, createdAt)
  return {messageId: id, isReplay: false}
}
