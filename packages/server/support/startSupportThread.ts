import {isDeepStrictEqual} from 'node:util'
import {type Kysely, sql, type Transaction} from 'kysely'
import type {NonEmptyArray} from 'parabol-client/types/generics'
import type AuthToken from '../database/types/AuthToken'
import type {DataLoaderWorker} from '../graphql/graphql'
import getKysely from '../postgres/getKysely'
import type {DB} from '../postgres/types/pg'
import {getUserId} from '../utils/authorization'
import copySupportDraftAttachments, {toSupportThreadContent} from './copySupportDraftAttachments'
import getSupportAttachmentFolders from './getSupportAttachmentFolders'
import getSupportThreadSubject from './getSupportThreadSubject'
import insertSupportMessage, {
  SUPPORT_PLAINTEXT_CONTENT_LIMIT,
  SUPPORT_REPLAY_WINDOW
} from './insertSupportMessage'
import insertSupportThreadMembers, {type NewSupportThreadMember} from './insertSupportThreadMembers'
import parseSupportMessageContent, {type ParsedSupportMessage} from './parseSupportMessageContent'

export interface SupportThreadStart {
  orgId: string
  isStaffStart: boolean
  draftMessage: ParsedSupportMessage
  newMembers: NonEmptyArray<NewSupportThreadMember>
  authToken: AuthToken
  dataLoader: DataLoaderWorker
}

const findReplayedThreadId = async (
  db: Kysely<DB> | Transaction<DB>,
  start: SupportThreadStart
) => {
  const {orgId, isStaffStart, draftMessage, authToken} = start
  const viewerId = getUserId(authToken)
  const candidateThreads = await db
    .selectFrom('SupportThread')
    .innerJoin('SupportThreadMember', 'SupportThreadMember.threadId', 'SupportThread.id')
    .innerJoinLateral(
      (eb) =>
        eb
          .selectFrom('SupportMessage')
          .select(['SupportMessage.content', 'SupportMessage.plaintextContent'])
          .whereRef('SupportMessage.threadId', '=', 'SupportThread.id')
          .orderBy('SupportMessage.createdAt')
          .orderBy('SupportMessage.id')
          .limit(1)
          .as('FirstMessage'),
      (join) => join.onTrue()
    )
    .select(['SupportThread.id', 'FirstMessage.content'])
    .where('SupportThreadMember.userId', '=', viewerId)
    .where('SupportThread.startedBy', '=', viewerId)
    .where('SupportThread.orgId', '=', orgId)
    .where('SupportThread.isStaffStarted', '=', isStaffStart)
    .where(
      'SupportThread.createdAt',
      '>',
      sql<Date>`now() - make_interval(secs => ${SUPPORT_REPLAY_WINDOW / 1000})`
    )
    .where(
      'FirstMessage.plaintextContent',
      '=',
      draftMessage.plaintextContent.slice(0, SUPPORT_PLAINTEXT_CONTENT_LIMIT)
    )
    .execute()
  const replayedThread = candidateThreads.find((candidate) =>
    isDeepStrictEqual(candidate.content, toSupportThreadContent(draftMessage.content, candidate.id))
  )
  return replayedThread?.id ?? null
}

const reserveSupportThreadId = async (pg: Kysely<DB>) => {
  const {rows} = await sql<{
    id: number
  }>`SELECT nextval(pg_get_serial_sequence('"SupportThread"', 'id'))::int AS id`.execute(pg)
  return rows[0]!.id
}

export default async function startSupportThread(
  start: SupportThreadStart
): Promise<{threadId: number; isReplay: boolean}> {
  const {orgId, isStaffStart, draftMessage, newMembers, authToken, dataLoader} = start
  const viewerId = getUserId(authToken)
  const pg = getKysely()
  const sentThreadId = await findReplayedThreadId(pg, start)
  if (sentThreadId !== null) return {threadId: sentThreadId, isReplay: true}
  const threadId = await reserveSupportThreadId(pg)
  const threadContent = await copySupportDraftAttachments(draftMessage.content, threadId, {
    authToken,
    dataLoader
  })
  const message = parseSupportMessageContent(
    JSON.stringify(threadContent),
    getSupportAttachmentFolders(threadId, false)
  )
  return pg.transaction().execute(async (trx) => {
    await sql`SELECT pg_advisory_xact_lock(hashtextextended(${`createSupportThread:${viewerId}`}, 0))`.execute(
      trx
    )
    const replayedThreadId = await findReplayedThreadId(trx, start)
    if (replayedThreadId !== null) return {threadId: replayedThreadId, isReplay: true}
    await trx
      .insertInto('SupportThread')
      .values({
        id: threadId,
        orgId,
        subject: getSupportThreadSubject(draftMessage.plaintextContent),
        startedBy: viewerId,
        isStaffStarted: isStaffStart
      })
      .execute()
    await insertSupportThreadMembers(trx, threadId, newMembers)
    await insertSupportMessage(trx, {
      ...message,
      threadId,
      authorId: viewerId,
      isStaffAuthor: isStaffStart,
      isInternal: false
    })
    return {threadId, isReplay: false}
  })
}
