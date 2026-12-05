import type {InboxNotification} from './useInboxNotifications'

export interface InboxFilters {
  query: string
}

const filterInboxNotifications = (
  notifications: readonly InboxNotification[],
  {query}: InboxFilters
): readonly InboxNotification[] => {
  if (!query) return notifications
  const lowerCaseQuery = query.toLowerCase()
  return notifications.filter(({searchText}) =>
    searchText
      .toLowerCase()
      .split('\n')
      .some((name) => name.includes(lowerCaseQuery))
  )
}

export default filterInboxNotifications
