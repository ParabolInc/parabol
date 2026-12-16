import type {RefObject} from 'react'
import SearchQueryInput from '../../components/SearchQueryInput'
import type {InboxFilters} from './filterInboxNotifications'
import keepNotificationsArrival from './keepNotificationsArrival'
import ScopeFilterControls from './scope/ScopeFilterControls'
import type {ScopeOptionsByKind} from './scope/ScopeFilterValue'
import type {InboxSearchChanges} from './useInboxFilters'

interface Props {
  panelId: string
  searchInputRef: RefObject<HTMLInputElement | null>
  filters: InboxFilters
  scopeOptionsByKind: ScopeOptionsByKind
  refineInbox: (changes: InboxSearchChanges) => void
}

const InboxFilterPanel = (props: Props) => {
  const {panelId, searchInputRef, filters, scopeOptionsByKind, refineInbox} = props
  return (
    <div id={panelId} className='border-hairline border-b px-4 py-3'>
      <SearchQueryInput
        label='Search the New tab'
        historyState={keepNotificationsArrival}
        inputRef={searchInputRef}
      />
      <ScopeFilterControls
        scope={filters.scope}
        scopeOptionsByKind={scopeOptionsByKind}
        onRefineScope={(scope) => refineInbox({scope})}
        scopeFilterClassName='mt-3'
      />
    </div>
  )
}

export default InboxFilterPanel
