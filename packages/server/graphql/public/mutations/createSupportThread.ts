import {sql} from 'kysely'
import getKysely from '../../../postgres/getKysely'
import getSupportThreadSubject from '../../../support/getSupportThreadSubject'
import insertSupportMessage, {
  SUPPORT_PLAINTEXT_CONTENT_LIMIT,
  SUPPORT_REPLAY_WINDOW
} from '../../../support/insertSupportMessage'
import parseSupportMessageContent from '../../../support/parseSupportMessageContent'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'

const createSupportThread: MutationResolvers['createSupportThread'] = async (
  _source,
  {orgId, content},
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)
  const message = parseSupportMessageContent(content)
  const pg = getKysely()
  const threadId = await pg.transaction().execute(async (trx) => {
    await sql`SELECT pg_advisory_xact_lock(hashtextextended(${`createSupportThread:${viewerId}`}, 0))`.execute(
      trx
    )

    const replayedThread = await trx
      .selectFrom('SupportThread')
      .innerJoin('SupportThreadMember', 'SupportThreadMember.threadId', 'SupportThread.id')
      .select('SupportThread.id')
      .where('SupportThreadMember.userId', '=', viewerId)
      .where('SupportThread.startedBy', '=', viewerId)
      .where('SupportThread.orgId', '=', orgId)
      .where('SupportThread.isStaffStarted', '=', false)
      .where(
        'SupportThread.createdAt',
        '>',
        sql<Date>`now() - make_interval(secs => ${SUPPORT_REPLAY_WINDOW / 1000})`
      )
      .where((eb) => {
        const getFirstMessage = () =>
          eb
            .selectFrom('SupportMessage')
            .whereRef('SupportMessage.threadId', '=', 'SupportThread.id')
            .orderBy('SupportMessage.createdAt')
            .orderBy('SupportMessage.id')
            .limit(1)
        return eb.and([
          eb(
            getFirstMessage().select('SupportMessage.plaintextContent'),
            '=',
            message.plaintextContent.slice(0, SUPPORT_PLAINTEXT_CONTENT_LIMIT)
          ),
          eb(getFirstMessage().select('SupportMessage.content'), '=', message.content)
        ])
      })
      .executeTakeFirst()
    if (replayedThread) return replayedThread.id

    const {id} = await trx
      .insertInto('SupportThread')
      .values({
        orgId,
        subject: getSupportThreadSubject(message.plaintextContent),
        startedBy: viewerId
      })
      .returning('id')
      .executeTakeFirstOrThrow()
    await trx
      .insertInto('SupportThreadMember')
      .values({threadId: id, userId: viewerId, isStaff: false})
      .execute()
    await insertSupportMessage(trx, {
      ...message,
      threadId: id,
      authorId: viewerId,
      isStaffAuthor: false,
      isInternal: false
    })
    return id
  })
  dataLoader.clearAll(['supportThreads', 'supportMessages'])
  return {threadId}
}

export default createSupportThread
