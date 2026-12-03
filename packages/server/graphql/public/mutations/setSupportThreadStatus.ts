import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import getKysely from '../../../postgres/getKysely'
import insertSupportThreadMembers from '../../../support/insertSupportThreadMembers'
import isSupportStaffWriter from '../../../support/isSupportStaffWriter'
import SupportThreadId from '../../../support/SupportThreadId'
import supportThreadReopenFields from '../../../support/supportThreadReopenFields'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'

const setSupportThreadStatus: MutationResolvers['setSupportThreadStatus'] = async (
  _source,
  {threadId: threadCode, status},
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)
  const threadId = SupportThreadId.split(threadCode)
  if (threadId === null) {
    throw new GraphQLError('Support thread not found', {extensions: {code: 'NOT_FOUND'}})
  }
  const isStaffWriter = await isSupportStaffWriter(threadId, viewerId, authToken, dataLoader)
  await getKysely()
    .transaction()
    .execute(async (trx) => {
      await trx
        .updateTable('SupportThread')
        .set(
          status === 'resolved'
            ? {status, resolvedAt: sql<Date>`now()`, resolvedBy: viewerId}
            : supportThreadReopenFields
        )
        .where('id', '=', threadId)
        .where('status', '!=', status)
        .execute()
      if (isStaffWriter) {
        await insertSupportThreadMembers(trx, threadId, [{userId: viewerId, isStaff: true}])
      }
    })
  dataLoader.clearAll(['supportThreads', 'supportMessages'])
  return {threadId}
}

export default setSupportThreadStatus
