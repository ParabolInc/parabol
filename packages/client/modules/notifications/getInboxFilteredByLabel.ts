import type {InboxFilters} from './filterInboxNotifications'
import type {ScopeFilterValue} from './scope/ScopeFilterValue'
import SCOPE_KIND_COPY, {SUPPORT_PILL_COPY} from './scope/scopeKindCopy'

const getScopeLabel = (scope: ScopeFilterValue, scopeName: string | null) => {
  if (scope.kind === 'all') return null
  if (scope.kind === 'support') return SUPPORT_PILL_COPY.pillLabel
  const {label} = SCOPE_KIND_COPY[scope.kind]
  return scopeName ? `${label}: ${scopeName}` : label
}

const getInboxFilteredByLabel = ({query, scope}: InboxFilters, scopeName: string | null) => {
  const filterLabels = [getScopeLabel(scope, scopeName), query && `“${query}”`].filter(Boolean)
  return `Filtered by ${filterLabels.join(' · ')}`
}

export default getInboxFilteredByLabel
