import isScopeKind from './isScopeKind'
import {SCOPE_ID_PARAMS, type ScopeFilterValue} from './ScopeFilterValue'

const parseScopeFilter = (searchStr: string): ScopeFilterValue => {
  const searchParams = new URLSearchParams(searchStr)
  const about = searchParams.get('about')
  if (!isScopeKind(about)) return {kind: 'all'}
  return {kind: about, id: searchParams.get(SCOPE_ID_PARAMS[about]) || null}
}

export default parseScopeFilter
