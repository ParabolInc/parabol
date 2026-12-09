import type {ScopeFilterValue} from '../scope/ScopeFilterValue'
import type {HistoryRow} from './HistoryRow'

const getHistoryPickedScopeName = (scope: ScopeFilterValue, rows: readonly HistoryRow[]) => {
  if (scope.kind === 'all' || scope.kind === 'support' || scope.id === null) return null
  const {kind, id} = scope
  const rowScope = rows.find(
    (row) => row.scope?.kind === kind && row.scope.option?.id === id
  )?.scope
  return rowScope?.option?.name ?? null
}

export default getHistoryPickedScopeName
