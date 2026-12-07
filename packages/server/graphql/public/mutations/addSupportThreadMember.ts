import type {NonEmptyArray} from 'parabol-client/types/generics'
import getKysely from '../../../postgres/getKysely'
import insertSupportThreadMembers, {
  type NewSupportThreadMember
} from '../../../support/insertSupportThreadMembers'
import isSupportStaffWriter from '../../../support/isSupportStaffWriter'
import publishSupportThreadEvent from '../../../support/publishSupportThreadEvent'
import SupportThreadId from '../../../support/SupportThreadId'
import {getUserId} from '../../../utils/authorization'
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
  const addedUserIds = await getKysely()
    .transaction()
    .execute((trx) => insertSupportThreadMembers(trx, threadId, newMembers))
  dataLoader.clearAll(['supportThreads', 'supportMessages'])
  const data = {threadId}
  if (addedUserIds.includes(userId)) {
    await publishSupportThreadEvent('AddSupportThreadMemberPayload', data, {
      isStaffOnly: false,
      dataLoader,
      subOptions: {mutatorId, operationId}
    })
  }
  return data
}

export default addSupportThreadMember
