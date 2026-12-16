import type {DataLoaderWorker} from '../graphql/graphql'
import countUnreadSupportMessages from './countUnreadSupportMessages'
import getViewerSupportThreads from './getViewerSupportThreads'
import isSupportChatOn from './isSupportChatOn'

export default async function getUnreadSupportMessageCount(
  viewerId: string,
  dataLoader: DataLoaderWorker
): Promise<number> {
  if (!isSupportChatOn()) return 0
  const viewerThreads = await getViewerSupportThreads(viewerId, dataLoader)
  const unreadCounts = await Promise.all(
    viewerThreads.map(async ({thread, member}) => {
      const messages = await dataLoader.get('publicSupportMessagesByThreadId').load(thread.id)
      return countUnreadSupportMessages(messages, viewerId, member.lastSeenAt)
    })
  )
  return unreadCounts.reduce((total, unreadCount) => total + unreadCount, 0)
}
