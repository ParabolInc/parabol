import type {
  ScopeFilterValue,
  ScopeKind,
  ScopeOption,
  ScopeOptionsByKind
} from '../scope/ScopeFilterValue'
import getHistoryPickedScopeName from './getHistoryPickedScopeName'
import {getTeamGroup} from './getHistoryScopeOptions'
import type {HistoryRow} from './HistoryRow'

export interface HistoryPickedOption {
  kind: ScopeKind
  option: ScopeOption
}

interface PickSources {
  lastPickedOption: HistoryPickedOption | null
  newestPageOptions: readonly ScopeOption[]
  rows: readonly HistoryRow[]
  viewerTeamIds: ReadonlySet<string>
}

const getHistoryPickerOptions = (
  scope: ScopeFilterValue,
  scopeOptionsByKind: ScopeOptionsByKind,
  {lastPickedOption, newestPageOptions, rows, viewerTeamIds}: PickSources
): ScopeOptionsByKind => {
  if (scope.kind === 'all' || scope.kind === 'support' || scope.id === null) {
    return scopeOptionsByKind
  }
  const {kind, id} = scope
  const options = scopeOptionsByKind[kind]
  if (options.some((option) => option.id === id)) return scopeOptionsByKind
  const pickedOption =
    lastPickedOption?.kind === kind && lastPickedOption.option.id === id
      ? lastPickedOption.option
      : kind === 'page'
        ? newestPageOptions.find((option) => option.id === id)
        : undefined
  if (pickedOption) return {...scopeOptionsByKind, [kind]: [...options, pickedOption]}
  const rowName = getHistoryPickedScopeName(scope, rows)
  if (rowName === null) return scopeOptionsByKind
  const group =
    kind === 'team'
      ? getTeamGroup({isArchived: false, isViewerOnTeam: viewerTeamIds.has(id)})
      : undefined
  return {...scopeOptionsByKind, [kind]: [...options, {id, name: rowName, group}]}
}

export default getHistoryPickerOptions
