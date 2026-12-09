import getEffectiveScopeFilter from './getEffectiveScopeFilter'
import hasScopePicker from './hasScopePicker'
import type {ScopeFilterValue, ScopeOptionsByKind} from './ScopeFilterValue'

const getPickableScopeFilter = (
  scope: ScopeFilterValue,
  scopeOptionsByKind: ScopeOptionsByKind
): ScopeFilterValue =>
  scope.kind === 'all' ||
  scope.kind === 'support' ||
  hasScopePicker(scope.kind, scopeOptionsByKind[scope.kind])
    ? getEffectiveScopeFilter(scope, scopeOptionsByKind)
    : {kind: scope.kind, id: null}

export default getPickableScopeFilter
