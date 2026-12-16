import type {ScopeFilterValue, ScopeOptionsByKind} from './ScopeFilterValue'

const getEffectiveScopeFilter = (
  value: ScopeFilterValue,
  scopeOptionsByKind: ScopeOptionsByKind
): ScopeFilterValue => {
  if (value.kind === 'all' || value.kind === 'support' || value.id === null) return value
  const isOffered = scopeOptionsByKind[value.kind].some(({id}) => id === value.id)
  return isOffered ? value : {kind: value.kind, id: null}
}

export default getEffectiveScopeFilter
