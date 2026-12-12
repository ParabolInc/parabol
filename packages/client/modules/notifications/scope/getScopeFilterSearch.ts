import {SCOPE_ID_PARAMS, type ScopeFilterSearch, type ScopeFilterValue} from './ScopeFilterValue'

const getScopeFilterSearch = (value: ScopeFilterValue): ScopeFilterSearch => {
  const scopeFilterSearch: ScopeFilterSearch = {
    about: undefined,
    orgId: undefined,
    teamId: undefined,
    pageId: undefined,
    show: undefined
  }
  if (value.kind === 'all') return scopeFilterSearch
  scopeFilterSearch.about = value.kind
  if (value.kind === 'support') return scopeFilterSearch
  scopeFilterSearch[SCOPE_ID_PARAMS[value.kind]] = value.id ?? undefined
  return scopeFilterSearch
}

export default getScopeFilterSearch
