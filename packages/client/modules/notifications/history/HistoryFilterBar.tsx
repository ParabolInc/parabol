import {type Ref, useState} from 'react'
import Redirect from '../../../routing/Redirect'
import getEffectiveScopeFilter from '../scope/getEffectiveScopeFilter'
import getScopeFilterSearch from '../scope/getScopeFilterSearch'
import ScopeFilterControls from '../scope/ScopeFilterControls'
import type {ScopeFilterValue, ScopeOption, ScopeOptionsByKind} from '../scope/ScopeFilterValue'
import getHistoryPickerOptions, {type HistoryPickedOption} from './getHistoryPickerOptions'
import type {HistoryRow} from './HistoryRow'
import {HISTORY_PAGE_SEARCH_MAX_LENGTH} from './historyQueryVariables'

interface Props {
  scope: ScopeFilterValue
  scopeOptionsByKind: ScopeOptionsByKind
  rows: readonly HistoryRow[]
  viewerTeamIds: ReadonlySet<string>
  newestPageOptions: readonly ScopeOption[]
  isScopeLoaded: boolean
  allPillRef: Ref<HTMLButtonElement>
  onRefineScope: (scope: ScopeFilterValue) => void
  onSearchPages: (query: string) => void
}

const HistoryFilterBar = (props: Props) => {
  const {scope, scopeOptionsByKind, rows, viewerTeamIds, isScopeLoaded, allPillRef} = props
  const {newestPageOptions, onRefineScope, onSearchPages} = props
  const [lastPickedOption, setLastPickedOption] = useState<HistoryPickedOption | null>(null)
  const shownOptionsByKind = getHistoryPickerOptions(scope, scopeOptionsByKind, {
    lastPickedOption,
    newestPageOptions,
    rows,
    viewerTeamIds
  })
  const shownScope = getEffectiveScopeFilter(scope, shownOptionsByKind)
  const refineScope = (nextScope: ScopeFilterValue) => {
    if (nextScope.kind !== 'all') {
      const pickedOption = shownOptionsByKind[nextScope.kind].find(({id}) => id === nextScope.id)
      if (pickedOption) setLastPickedOption({kind: nextScope.kind, option: pickedOption})
    }
    onRefineScope(nextScope)
  }
  return (
    <div className='border-hairline border-b px-4 py-3'>
      <ScopeFilterControls
        scope={shownScope}
        scopeOptionsByKind={shownOptionsByKind}
        onRefineScope={refineScope}
        onPickerQueryChange={(kind, query) => {
          if (kind === 'page') onSearchPages(query)
        }}
        pickerSearchMaxLengthByKind={{page: HISTORY_PAGE_SEARCH_MAX_LENGTH}}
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
