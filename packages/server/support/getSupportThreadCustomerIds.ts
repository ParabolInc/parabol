import type {DataLoaderWorker} from '../graphql/graphql'
import isValid from '../graphql/isValid'
import getSupportThreadMember from './getSupportThreadMember'

export default async function getSupportThreadCustomerIds(
  threadId: number,
  dataLoader: DataLoaderWorker
): Promise<string[]> {
  const members = await dataLoader.get('supportThreadMembersByThreadId').load(threadId)
  const customerMembers = await Promise.all(
    members
      .filter(({isStaff}) => !isStaff)
      .map(({userId}) => getSupportThreadMember(threadId, userId, null, dataLoader))
  )
  return customerMembers.filter(isValid).map(({userId}) => userId)
}
