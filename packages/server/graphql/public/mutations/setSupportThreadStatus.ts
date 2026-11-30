import {sql} from 'kysely'
import getKysely from '../../../postgres/getKysely'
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
  const threadId = SupportThreadId.split(threadCode)!
  await getKysely()
    .updateTable('SupportThread')
    .set(
      status === 'resolved'
        ? {status, resolvedAt: sql<Date>`now()`, resolvedBy: viewerId}
        : supportThreadReopenFields
    )
    .where('id', '=', threadId)
    .where('status', '!=', status)
    .execute()
  dataLoader.clearAll(['supportThreads', 'supportMessages'])
  return {threadId}
}

export default setSupportThreadStatus
