import type {Ref} from 'react'
import Redirect from '../../../routing/Redirect'
import getEffectiveScopeFilter from '../scope/getEffectiveScopeFilter'
import getScopeFilterSearch from '../scope/getScopeFilterSearch'
import ScopeFilterControls from '../scope/ScopeFilterControls'
import type {ScopeFilterValue, ScopeOptionsByKind} from '../scope/ScopeFilterValue'
import getHistoryPickedScopeName from './getHistoryPickedScopeName'
import type {HistoryRow} from './HistoryRow'

interface Props {
  scope: ScopeFilterValue
  scopeOptionsByKind: ScopeOptionsByKind
  rows: readonly HistoryRow[]
  isScopeLoaded: boolean
  allPillRef: Ref<HTMLButtonElement>
  onRefineScope: (scope: ScopeFilterValue) => void
}

const withPickedOption = (
  scope: ScopeFilterValue,
  scopeOptionsByKind: ScopeOptionsByKind,
  pickedName: string | null
): ScopeOptionsByKind => {
  if (scope.kind === 'all' || scope.id === null || pickedName === null) return scopeOptionsByKind
  const options = scopeOptionsByKind[scope.kind]
  if (options.some(({id}) => id === scope.id)) return scopeOptionsByKind
  return {...scopeOptionsByKind, [scope.kind]: [...options, {id: scope.id, name: pickedName}]}
}

const HistoryFilterBar = (props: Props) => {
  const {scope, scopeOptionsByKind, rows, isScopeLoaded, allPillRef, onRefineScope} = props
  const pickedName = getHistoryPickedScopeName(scope, scopeOptionsByKind, rows)
  const shownOptionsByKind = withPickedOption(scope, scopeOptionsByKind, pickedName)
  const shownScope = getEffectiveScopeFilter(scope, shownOptionsByKind)
  return (
    <div className='border-hairline border-b px-4 py-3'>
      <ScopeFilterControls
        scope={shownScope}
        scopeOptionsByKind={shownOptionsByKind}
        onRefineScope={onRefineScope}
        allPillRef={allPillRef}
      />
      {isScopeLoaded && shownScope !== scope && (
        <Redirect
          to='/notifications/history'
          search={(prev) => ({...prev, ...getScopeFilterSearch(shownScope)})}
          replace
        />
      )}
    </div>
  )
}

export default HistoryFilterBar
