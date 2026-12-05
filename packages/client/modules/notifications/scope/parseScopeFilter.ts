import {SCOPE_ID_PARAMS, type ScopeFilterValue, type ScopeKind} from './ScopeFilterValue'

const isScopeKind = (about: string | null): about is ScopeKind =>
  about !== null && Object.hasOwn(SCOPE_ID_PARAMS, about)

const parseScopeFilter = (searchStr: string): ScopeFilterValue => {
  const searchParams = new URLSearchParams(searchStr)
  const about = searchParams.get('about')
  if (!isScopeKind(about)) return {kind: 'all'}
  return {kind: about, id: searchParams.get(SCOPE_ID_PARAMS[about]) || null}
}

export default parseScopeFilter
