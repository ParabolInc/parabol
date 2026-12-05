import {type RefObject, useState} from 'react'
import SearchQueryInput from '../../components/SearchQueryInput'
import type {InboxFilters} from './filterInboxNotifications'
import keepNotificationsArrival from './keepNotificationsArrival'
import hasScopePicker from './scope/hasScopePicker'
import ScopeFilter from './scope/ScopeFilter'
import type {ScopeFilterValue, ScopeKind, ScopeOptionsByKind} from './scope/ScopeFilterValue'
import ScopePicker from './scope/ScopePicker'
import type {InboxSearchChanges} from './useInboxFilters'

interface Props {
  panelId: string
  searchInputRef: RefObject<HTMLInputElement | null>
  filters: InboxFilters
  scopeOptionsByKind: ScopeOptionsByKind
  refineInbox: (changes: InboxSearchChanges) => void
}

interface OpenPicker {
  kind: ScopeKind
  isFromPill: boolean
}

const InboxFilterPanel = (props: Props) => {
  const {panelId, searchInputRef, filters, scopeOptionsByKind, refineInbox} = props
  const {scope} = filters
  const [openPicker, setOpenPicker] = useState<OpenPicker | null>(null)
  const getPickerScope = (value: ScopeFilterValue) =>
    value.kind !== 'all' && hasScopePicker(value.kind, scopeOptionsByKind[value.kind])
      ? value
      : null
  const pickKind = (kind: ScopeKind | 'all') => {
    const kindScope: ScopeFilterValue = kind === 'all' ? {kind} : {kind, id: null}
    if (kind !== scope.kind) refineInbox({scope: kindScope})
    const pillPickerScope = getPickerScope(kindScope)
    setOpenPicker(pillPickerScope && {kind: pillPickerScope.kind, isFromPill: true})
  }
  const pickerScope = getPickerScope(scope)
  return (
    <div id={panelId} className='border-hairline border-b px-4 py-3'>
      <SearchQueryInput
        label='Search Inbox'
        historyState={keepNotificationsArrival}
        inputRef={searchInputRef}
      />
      <ScopeFilter kind={scope.kind} onPickKind={pickKind} />
      {pickerScope && (
        <ScopePicker
          kind={pickerScope.kind}
          options={scopeOptionsByKind[pickerScope.kind]}
          pickedId={pickerScope.id}
          isOpen={openPicker?.kind === pickerScope.kind}
          shouldFocusFirstItem={openPicker?.isFromPill === true}
          onOpenChange={(isOpen) =>
            setOpenPicker(isOpen ? {kind: pickerScope.kind, isFromPill: false} : null)
          }
          onPick={(id) => refineInbox({scope: {kind: pickerScope.kind, id}})}
        />
      )}
    </div>
  )
}

export default InboxFilterPanel
