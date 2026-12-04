const MAX_UNREAD_COUNT_SHOWN = 99

const getUnreadCountBadgeText = (unreadCount: number) =>
  unreadCount > MAX_UNREAD_COUNT_SHOWN ? `${MAX_UNREAD_COUNT_SHOWN}+` : String(unreadCount)

export default getUnreadCountBadgeText
