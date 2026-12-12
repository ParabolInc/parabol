import type {ScopeFilterValue, ScopeOptionsByKind} from '../scope/ScopeFilterValue'
import type {HistoryShowKind} from './historyShowChoices'

export interface HistoryShowScope {
  kind: HistoryShowKind
  id: string
}

const getHistoryShowScope = (
  scope: ScopeFilterValue,
  scopeOptionsByKind: ScopeOptionsByKind
): HistoryShowScope | null => {
  if (scope.kind !== 'team' && scope.kind !== 'organization') return null
  if (scope.id !== null) return {kind: scope.kind, id: scope.id}
  const [onlyOrgOption, ...otherOrgOptions] = scopeOptionsByKind.organization
  return scope.kind === 'organization' && onlyOrgOption && otherOrgOptions.length === 0
    ? {kind: 'organization', id: onlyOrgOption.id}
    : null
}

export default getHistoryShowScope
