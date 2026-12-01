import type AuthToken from '../database/types/AuthToken'
import type {DataLoaderWorker} from '../graphql/graphql'
import type {SupportThreadMember} from '../postgres/types'
import {isSuperUser} from '../utils/authorization'

export default async function getSupportThreadMember(
  threadId: number,
  userId: string,
  authToken: AuthToken | null,
  dataLoader: DataLoaderWorker
): Promise<SupportThreadMember | null> {
  const thread = await dataLoader.get('supportThreads').load(threadId)
  if (!thread) return null
  const members = await dataLoader.get('supportThreadMembersByThreadId').load(threadId)
  const member = members.find((row) => row.userId === userId)
  if (!member) return null
  if (member.isStaff) return isSuperUser(authToken) ? member : null
  const organizationUser = await dataLoader
    .get('organizationUsersByUserIdOrgId')
    .load({orgId: thread.orgId, userId})
  return organizationUser ? member : null
}
