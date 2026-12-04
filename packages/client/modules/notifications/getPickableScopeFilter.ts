import getEffectiveScopeFilter from './scope/getEffectiveScopeFilter'
import hasScopePicker from './scope/hasScopePicker'
import type {ScopeFilterValue, ScopeOptionsByKind} from './scope/ScopeFilterValue'

const getPickableScopeFilter = (
  scope: ScopeFilterValue,
  scopeOptionsByKind: ScopeOptionsByKind
): ScopeFilterValue =>
  scope.kind === 'all' || hasScopePicker(scope.kind, scopeOptionsByKind[scope.kind])
    ? getEffectiveScopeFilter(scope, scopeOptionsByKind)
    : {kind: scope.kind, id: null}

export default getPickableScopeFilter
