import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import type {NonEmptyArray} from 'parabol-client/types/generics'
import getKysely from '../../../postgres/getKysely'
import insertSupportThreadMembers, {
  type NewSupportThreadMember
} from '../../../support/insertSupportThreadMembers'
import isSupportStaffWriter from '../../../support/isSupportStaffWriter'
import SupportThreadId from '../../../support/SupportThreadId'
import {getUserId} from '../../../utils/authorization'
import publish from '../../../utils/publish'
import type {MutationResolvers} from '../resolverTypes'

const addSupportThreadMember: MutationResolvers['addSupportThreadMember'] = async (
  _source,
  {threadId: threadCode, userId},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const viewerId = getUserId(authToken)
  const threadId = SupportThreadId.split(threadCode)!
  const operationId = dataLoader.share()
  const isStaffWriter = await isSupportStaffWriter(threadId, viewerId, authToken, dataLoader)
  const addedMember = {userId, isStaff: false}
  const newMembers: NonEmptyArray<NewSupportThreadMember> = isStaffWriter
    ? [{userId: viewerId, isStaff: true}, addedMember]
    : [addedMember]
  await getKysely()
    .transaction()
    .execute((trx) => insertSupportThreadMembers(trx, threadId, newMembers))
  dataLoader.clearAll(['supportThreads', 'supportMessages'])
  const data = {threadId}
  publish(SubscriptionChannel.NOTIFICATION, userId, 'AddSupportThreadMemberPayload', data, {
    mutatorId,
    operationId
  })
  return data
}

export default addSupportThreadMember
