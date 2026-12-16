import getScopeFilterSearch from '../scope/getScopeFilterSearch'
import {SCOPE_ID_PARAMS, type ScopeFilterValue} from '../scope/ScopeFilterValue'

const isScopeAlreadyShown = (search: Record<string, unknown>, nextScope: ScopeFilterValue) =>
  (nextScope.kind === 'team' || nextScope.kind === 'organization') &&
  nextScope.id !== null &&
  search.about === nextScope.kind &&
  search[SCOPE_ID_PARAMS[nextScope.kind]] === nextScope.id

const getRefinedHistorySearch = (search: Record<string, unknown>, nextScope: ScopeFilterValue) => ({
  ...search,
  ...getScopeFilterSearch(nextScope),
  ...(isScopeAlreadyShown(search, nextScope) && {show: search.show})
})

export default getRefinedHistorySearch
