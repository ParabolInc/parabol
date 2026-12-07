import getScopeFilterSearch from '../scope/getScopeFilterSearch'
import type {ScopeFilterValue} from '../scope/ScopeFilterValue'
import {getHistoryScopeVariables} from './historyQueryVariables'

const getRefinedHistorySearch = (search: Record<string, unknown>, nextScope: ScopeFilterValue) => {
  const nextSearch = {...search, ...getScopeFilterSearch(nextScope)}
  const isReloaded =
    JSON.stringify(getHistoryScopeVariables(search)) !==
    JSON.stringify(getHistoryScopeVariables(nextSearch))
  return isReloaded ? {...nextSearch, meeting: undefined} : nextSearch
}

export default getRefinedHistorySearch
