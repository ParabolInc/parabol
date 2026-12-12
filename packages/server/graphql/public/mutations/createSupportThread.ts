import {isDeepStrictEqual} from 'node:util'
import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import type {NonEmptyArray} from 'parabol-client/types/generics'
import getKysely from '../../../postgres/getKysely'
import copySupportDraftAttachments, {
  toSupportThreadContent
} from '../../../support/copySupportDraftAttachments'
import getSupportAttachmentFolders from '../../../support/getSupportAttachmentFolders'
import getSupportThreadSubject from '../../../support/getSupportThreadSubject'
import insertSupportMessage, {
  SUPPORT_PLAINTEXT_CONTENT_LIMIT,
  SUPPORT_REPLAY_WINDOW
} from '../../../support/insertSupportMessage'
import insertSupportThreadMembers, {
  type NewSupportThreadMember
} from '../../../support/insertSupportThreadMembers'
import parseSupportMessageContent from '../../../support/parseSupportMessageContent'
import publishSupportThreadEvent from '../../../support/publishSupportThreadEvent'
import {getUserId} from '../../../utils/authorization'
import type {DataLoaderWorker} from '../../graphql'
import type {MutationResolvers} from '../resolverTypes'

const getStaffStartMembers = async (
  orgId: string,
  viewerId: string,
  dataLoader: DataLoaderWorker
): Promise<NonEmptyArray<NewSupportThreadMember>> => {
  const [org, billingLeaderIds] = await Promise.all([
    dataLoader.get('organizations').load(orgId),
    dataLoader.get('billingLeadersIdsByOrgId').load(orgId)
  ])
  if (!org) {
    throw new GraphQLError('Organization not found', {extensions: {code: 'NOT_FOUND'}})
  }
  const otherBillingLeaderIds = billingLeaderIds.filter((userId) => userId !== viewerId)
  if (otherBillingLeaderIds.length === 0) {
    throw new GraphQLError(`${org.name} has no billing leaders to write to`, {
      extensions: {code: 'CONFLICT'}
    })
  }
  return [
    {userId: viewerId, isStaff: true},
    ...otherBillingLeaderIds.map((userId) => ({userId, isStaff: false}))
  ]
}

const createSupportThread: MutationResolvers['createSupportThread'] = async (
  _source,
  {orgId, content, isStaffStarted},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const viewerId = getUserId(authToken)
  const operationId = dataLoader.share()
  const isStaffStart = !!isStaffStarted
  const draftMessage = parseSupportMessageContent(content, [{scope: 'User', scopeCode: viewerId}])
  const newMembers: NonEmptyArray<NewSupportThreadMember> = isStaffStart
    ? await getStaffStartMembers(orgId, viewerId, dataLoader)
    : [{userId: viewerId, isStaff: false}]
  const pg = getKysely()
  const {threadId, isReplay} = await pg.transaction().execute(async (trx) => {
    await sql`SELECT pg_advisory_xact_lock(hashtextextended(${`createSupportThread:${viewerId}`}, 0))`.execute(
      trx
    )

    const candidateThreads = await trx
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
      isDeepStrictEqual(
        candidate.content,
        toSupportThreadContent(draftMessage.content, candidate.id)
      )
    )
    if (replayedThread) return {threadId: replayedThread.id, isReplay: true}

    const {id} = await trx
      .insertInto('SupportThread')
      .values({
        orgId,
        subject: getSupportThreadSubject(draftMessage.plaintextContent),
        startedBy: viewerId,
        isStaffStarted: isStaffStart
      })
      .returning('id')
      .executeTakeFirstOrThrow()
    await insertSupportThreadMembers(trx, id, newMembers)
    const threadContent = await copySupportDraftAttachments(draftMessage.content, id, {
      authToken,
      dataLoader
    })
    const message = parseSupportMessageContent(
      JSON.stringify(threadContent),
      getSupportAttachmentFolders(id, false)
    )
    await insertSupportMessage(trx, {
      ...message,
      threadId: id,
      authorId: viewerId,
      isStaffAuthor: isStaffStart,
      isInternal: false
    })
    return {threadId: id, isReplay: false}
  })
  dataLoader.clearAll(['supportThreads', 'supportMessages'])
  const data = {threadId}
  if (!isReplay) {
    await publishSupportThreadEvent('CreateSupportThreadPayload', data, {
      isStaffOnly: false,
      dataLoader,
      subOptions: {mutatorId, operationId}
    })
  }
  return data
}

export default createSupportThread
