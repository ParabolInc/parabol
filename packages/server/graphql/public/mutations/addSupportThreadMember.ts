import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import getKysely from '../../../postgres/getKysely'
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
    .insertInto('SupportThreadMember')
    .values({threadId, userId, isStaff: false})
    .onConflict((oc) => oc.columns(['threadId', 'userId']).doNothing())
    .execute()
  dataLoader.clearAll(['supportThreads', 'supportMessages'])
  const data = {threadId}
  publish(SubscriptionChannel.NOTIFICATION, userId, 'AddSupportThreadMemberPayload', data, {
    mutatorId,
    operationId
  })
  return data
}

export default addSupportThreadMember
