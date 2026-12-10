import type {InboxSupportThread} from './useInboxSupportThreads'

const getInboxSupportCounts = (
  supportThreads: readonly Pick<InboxSupportThread, 'unreadCount'>[]
) => {
  const unreadSupportMessageCount = supportThreads.reduce(
    (messageCount, {unreadCount}) => messageCount + unreadCount,
    0
  )
  return {unreadSupportMessageCount, hasUnreadSupportThread: unreadSupportMessageCount > 0}
}

export default getInboxSupportCounts
