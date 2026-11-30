import type {DataLoaderWorker} from '../graphql/graphql'
import type {SupportThreadMember} from '../postgres/types'

export default async function getSupportThreadMember(
  threadId: number,
  userId: string,
  dataLoader: DataLoaderWorker
): Promise<SupportThreadMember | null> {
  const thread = await dataLoader.get('supportThreads').load(threadId)
  if (!thread) return null
  const members = await dataLoader.get('supportThreadMembersByThreadId').load(threadId)
  const member = members.find((row) => row.userId === userId)
  if (!member) return null
  if (member.isStaff) return member
  const organizationUser = await dataLoader
    .get('organizationUsersByUserIdOrgId')
    .load({orgId: thread.orgId, userId})
  return organizationUser ? member : null
}
