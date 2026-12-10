import type {NotificationScope} from './getNotificationScope'
import type {ScopeFilterValue} from './scope/ScopeFilterValue'

export interface InboxFilters {
  query: string
  scope: ScopeFilterValue
}

interface FilterableInboxRow {
  scope: NotificationScope | null
  searchText: string
}

export const isInScope = (
  {scope}: {scope: NotificationScope | null},
  scopeFilter: ScopeFilterValue
) => {
  if (scopeFilter.kind === 'all') return true
  if (scopeFilter.kind === 'support' || scope?.kind !== scopeFilter.kind) return false
  return scopeFilter.id === null || scope.option?.id === scopeFilter.id
}

const matchesQuery = ({searchText}: FilterableInboxRow, lowerCaseQuery: string) =>
  searchText
    .toLowerCase()
    .split('\n')
    .some((name) => name.includes(lowerCaseQuery))

const filterInboxNotifications = <Row extends FilterableInboxRow>(
  rows: readonly Row[],
  {query, scope}: InboxFilters
): readonly Row[] => {
  if (!query && scope.kind === 'all') return rows
  const lowerCaseQuery = query.toLowerCase()
  return rows.filter(
    (row) => isInScope(row, scope) && (!lowerCaseQuery || matchesQuery(row, lowerCaseQuery))
  )
}

export default filterInboxNotifications
