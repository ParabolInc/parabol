import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import getKysely from '../../../postgres/getKysely'
import insertSupportThreadMembers from '../../../support/insertSupportThreadMembers'
import isSupportStaffWriter from '../../../support/isSupportStaffWriter'
import publishSupportThreadEvent from '../../../support/publishSupportThreadEvent'
import SupportThreadId from '../../../support/SupportThreadId'
import supportThreadReopenFields from '../../../support/supportThreadReopenFields'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'

const setSupportThreadStatus: MutationResolvers['setSupportThreadStatus'] = async (
  _source,
  {threadId: threadCode, status},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const viewerId = getUserId(authToken)
  const operationId = dataLoader.share()
  const threadId = SupportThreadId.split(threadCode)
  if (threadId === null) {
    throw new GraphQLError('Support thread not found', {extensions: {code: 'NOT_FOUND'}})
  }
  const isStaffWriter = await isSupportStaffWriter(threadId, viewerId, authToken, dataLoader)
  const {numUpdatedRows} = await getKysely()
    .transaction()
    .execute(async (trx) => {
      const statusUpdate = await trx
        .updateTable('SupportThread')
        .set(
          status === 'resolved'
            ? {status, resolvedAt: sql<Date>`now()`, resolvedBy: viewerId}
            : supportThreadReopenFields
        )
        .where('id', '=', threadId)
        .where('status', '!=', status)
        .executeTakeFirst()
      if (isStaffWriter) {
        await insertSupportThreadMembers(trx, threadId, [{userId: viewerId, isStaff: true}])
      }
      return statusUpdate
    })
  dataLoader.clearAll(['supportThreads', 'supportMessages'])
  const data = {threadId}
  if (numUpdatedRows > 0n) {
    await publishSupportThreadEvent('SetSupportThreadStatusPayload', data, {
      isStaffOnly: false,
      dataLoader,
      subOptions: {mutatorId, operationId}
    })
  }
  return data
}

export default setSupportThreadStatus
