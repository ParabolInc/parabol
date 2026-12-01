import parabolMark from '../../../static/images/brand/mark-color@3x.png'
import type AuthToken from '../database/types/AuthToken'
import type {DataLoaderWorker} from '../graphql/graphql'
import {isSuperUser} from '../utils/authorization'

export interface SupportAuthorSource {
  userId: string
  orgId: string
  name: string
  picture: string
  isStaff: boolean
}

export default async function getSupportAuthor(
  threadId: number,
  userId: string | null,
  dataLoader: DataLoaderWorker,
  authToken: AuthToken | null
): Promise<SupportAuthorSource | null> {
  if (!userId) return null
  const [thread, user, members] = await Promise.all([
    dataLoader.get('supportThreads').load(threadId),
    dataLoader.get('users').load(userId),
    dataLoader.get('supportThreadMembersByThreadId').load(threadId)
  ])
  if (!thread || !user) return null
  const isStaff = members.some((member) => member.userId === userId && member.isStaff)
  const picture = isStaff && !isSuperUser(authToken) ? parabolMark : user.picture
  return {userId, orgId: thread.orgId, name: user.preferredName, picture, isStaff}
}
