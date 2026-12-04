import {type RefObject, useState} from 'react'
import SearchQueryInput from '../../components/SearchQueryInput'
import type {InboxFilters} from './filterInboxNotifications'
import keepNotificationsArrival from './keepNotificationsArrival'
import hasScopePicker from './scope/hasScopePicker'
import ScopeFilter from './scope/ScopeFilter'
import type {ScopeKind, ScopeOptionsByKind} from './scope/ScopeFilterValue'
import ScopePicker from './scope/ScopePicker'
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
  const {scope} = filters
  const [openPickerKind, setOpenPickerKind] = useState<ScopeKind | null>(null)
  const pickKind = (kind: ScopeKind | 'all') => {
    if (kind !== scope.kind) refineInbox({scope: kind === 'all' ? {kind} : {kind, id: null}})
    const hasPicker = kind !== 'all' && hasScopePicker(kind, scopeOptionsByKind[kind])
    setOpenPickerKind(hasPicker ? kind : null)
  }
  return (
    <div id={panelId} className='border-hairline border-b px-4 py-3'>
      <SearchQueryInput
        label='Search Inbox'
        historyState={keepNotificationsArrival}
        inputRef={searchInputRef}
      />
      <ScopeFilter kind={scope.kind} onPickKind={pickKind} />
      {scope.kind !== 'all' && hasScopePicker(scope.kind, scopeOptionsByKind[scope.kind]) && (
        <ScopePicker
          kind={scope.kind}
          options={scopeOptionsByKind[scope.kind]}
          pickedId={scope.id}
          isOpen={openPickerKind === scope.kind}
          onOpenChange={(isOpen) => setOpenPickerKind(isOpen ? scope.kind : null)}
          onPick={(id) => refineInbox({scope: {kind: scope.kind, id}})}
        />
      )}
    </div>
  )
}

export default InboxFilterPanel
