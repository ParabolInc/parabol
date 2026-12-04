import type {ScopeFilterValue} from './scope/ScopeFilterValue'
import type {InboxNotification} from './useInboxNotifications'

export interface InboxFilters {
  query: string
  scope: ScopeFilterValue
}

const isInScope = ({scope}: InboxNotification, scopeFilter: ScopeFilterValue) => {
  if (scopeFilter.kind === 'all') return true
  if (scope?.kind !== scopeFilter.kind) return false
  return scopeFilter.id === null || scope.option?.id === scopeFilter.id
}

const matchesQuery = ({searchText}: InboxNotification, lowerCaseQuery: string) =>
  searchText
    .toLowerCase()
    .split('\n')
    .some((name) => name.includes(lowerCaseQuery))

const filterInboxNotifications = (
  notifications: readonly InboxNotification[],
  {query, scope}: InboxFilters
): readonly InboxNotification[] => {
  if (!query && scope.kind === 'all') return notifications
  const lowerCaseQuery = query.toLowerCase()
  return notifications.filter(
    (notification) =>
      isInScope(notification, scope) &&
      (!lowerCaseQuery || matchesQuery(notification, lowerCaseQuery))
  )
}

export default filterInboxNotifications
