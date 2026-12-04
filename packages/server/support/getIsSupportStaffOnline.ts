import type {DataLoaderWorker} from '../graphql/graphql'
import isValid from '../graphql/isValid'
import {getUserSocketCount} from '../utils/getUserSocketCount'

export default async function getIsSupportStaffOnline(
  threadId: number,
  dataLoader: DataLoaderWorker
): Promise<boolean> {
  const members = await dataLoader.get('supportThreadMembersByThreadId').load(threadId)
  const staffIds = members.filter(({isStaff}) => isStaff).map(({userId}) => userId)
  const staffUsers = (await dataLoader.get('users').loadMany(staffIds)).filter(isValid)
  const socketCounts = await Promise.all(
    staffUsers.filter(({rol}) => rol === 'su').map(({id}) => getUserSocketCount(id))
  )
  return socketCounts.some((socketCount) => socketCount > 0)
}
