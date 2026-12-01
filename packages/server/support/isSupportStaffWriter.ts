import type AuthToken from '../database/types/AuthToken'
import type {DataLoaderWorker} from '../graphql/graphql'
import {isSuperUser} from '../utils/authorization'

export default async function isSupportStaffWriter(
  threadId: number,
  viewerId: string,
  authToken: AuthToken,
  dataLoader: DataLoaderWorker
): Promise<boolean> {
  const members = await dataLoader.get('supportThreadMembersByThreadId').load(threadId)
  const viewerMember = members.find(({userId}) => userId === viewerId)
  return viewerMember ? viewerMember.isStaff : isSuperUser(authToken)
}
