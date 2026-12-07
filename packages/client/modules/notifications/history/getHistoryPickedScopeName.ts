import type {ScopeFilterValue, ScopeOptionsByKind} from '../scope/ScopeFilterValue'
import type {HistoryRow} from './HistoryRow'

const getHistoryPickedScopeName = (
  scope: ScopeFilterValue,
  scopeOptionsByKind: ScopeOptionsByKind,
  rows: readonly HistoryRow[]
) => {
  if (scope.kind === 'all' || scope.id === null) return null
  const {kind, id} = scope
  const pickedOption = scopeOptionsByKind[kind].find((option) => option.id === id)
  if (pickedOption) return pickedOption.name
  const rowScope = rows.find(
    (row) => row.scope?.kind === kind && row.scope.option?.id === id
  )?.scope
  return rowScope?.option?.name ?? null
}

export default getHistoryPickedScopeName
