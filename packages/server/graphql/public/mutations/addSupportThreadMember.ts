import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import getKysely from '../../../postgres/getKysely'
import insertSupportThreadMembers from '../../../support/insertSupportThreadMembers'
import SupportThreadId from '../../../support/SupportThreadId'
import publish from '../../../utils/publish'
import type {MutationResolvers} from '../resolverTypes'

const addSupportThreadMember: MutationResolvers['addSupportThreadMember'] = async (
  _source,
  {threadId: threadCode, userId},
  {dataLoader, socketId: mutatorId}
) => {
  const threadId = SupportThreadId.split(threadCode)!
  const operationId = dataLoader.share()
  await getKysely()
    .transaction()
    .execute((trx) => insertSupportThreadMembers(trx, threadId, [{userId, isStaff: false}]))
  dataLoader.clearAll(['supportThreads', 'supportMessages'])
  const data = {threadId}
  publish(SubscriptionChannel.NOTIFICATION, userId, 'AddSupportThreadMemberPayload', data, {
    mutatorId,
    operationId
  })
  return data
}

export default addSupportThreadMember
