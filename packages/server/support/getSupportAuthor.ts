import type {DataLoaderWorker} from '../graphql/graphql'

export interface SupportAuthorSource {
  userId: string
  name: string
  picture: string
  isStaff: boolean
}

export default async function getSupportAuthor(
  threadId: number,
  userId: string | null,
  dataLoader: DataLoaderWorker
): Promise<SupportAuthorSource | null> {
  if (!userId) return null
  const [user, members] = await Promise.all([
    dataLoader.get('users').load(userId),
    dataLoader.get('supportThreadMembersByThreadId').load(threadId)
  ])
  if (!user) return null
  const isStaff = members.some((member) => member.userId === userId && member.isStaff)
  return {userId, name: user.preferredName, picture: user.picture, isStaff}
}
