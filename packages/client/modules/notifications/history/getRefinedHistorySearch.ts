import getScopeFilterSearch from '../scope/getScopeFilterSearch'
import type {ScopeFilterValue} from '../scope/ScopeFilterValue'

const getRefinedHistorySearch = (search: Record<string, unknown>, nextScope: ScopeFilterValue) => ({
  ...search,
  ...getScopeFilterSearch(nextScope)
})

export default getRefinedHistorySearch
