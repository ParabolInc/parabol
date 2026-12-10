import {useEffect, useId, useRef, useState} from 'react'
import type {SupportStartOrg} from '../../hooks/useSupportStartOrgs'
import InboxFilteredBy from './InboxFilteredBy'
import InboxFilterPanel from './InboxFilterPanel'
import NotificationsList from './NotificationsList'
import NotificationsListFoot from './NotificationsListFoot'
import NotificationsListHeader from './NotificationsListHeader'
import {INBOX_PANEL_ID, INBOX_TAB_ID} from './NotificationsTabs'
import notificationsListColumnClassName from './notificationsListColumnClassName'
import type {InboxView} from './useInbox'

interface Props {
  inbox: InboxView
  selectedId: string | null
  isWide: boolean
  startOrgs: readonly SupportStartOrg[]
}

const NotificationsInboxColumn = ({inbox, selectedId, isWide, startOrgs}: Props) => {
  const {filters, isFiltered, filteredByLabel, clearInboxFilters} = inbox
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false)
  const filterPanelId = useId()
  const filterToggleRef = useRef<HTMLButtonElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (isFilterPanelOpen) searchInputRef.current?.focus()
  }, [isFilterPanelOpen])
  const clearFilters = () => {
    const focusTargetRef = isFilterPanelOpen ? searchInputRef : filterToggleRef
    focusTargetRef.current?.focus()
    clearInboxFilters()
  }
  return (
    <section className={notificationsListColumnClassName(!!selectedId)}>
      <NotificationsListHeader
        inbox={inbox}
        isFilterPanelOpen={isFilterPanelOpen}
        filterPanelId={filterPanelId}
        filterToggleRef={filterToggleRef}
        onToggleFilterPanel={() => setIsFilterPanelOpen(!isFilterPanelOpen)}
      />
      {isFilterPanelOpen && (
        <InboxFilterPanel
          panelId={filterPanelId}
          searchInputRef={searchInputRef}
          filters={filters}
          scopeOptionsByKind={inbox.scopeOptionsByKind}
          refineInbox={inbox.refineInbox}
        />
      )}
      {isFiltered && !isFilterPanelOpen && (
        <InboxFilteredBy label={filteredByLabel} onClear={clearFilters} />
      )}
      <div
        role='tabpanel'
        id={INBOX_PANEL_ID}
        aria-labelledby={INBOX_TAB_ID}
        className='min-h-0 flex-1 overflow-y-auto'
      >
        <NotificationsList
          sections={inbox.sections}
          selectedId={selectedId}
          isWide={isWide}
          hasMoreThanCap={inbox.hasMoreThanCap}
          query={filters.query}
          isFiltered={isFiltered}
          onClearFilters={clearFilters}
        />
      </div>
      <NotificationsListFoot startOrgs={startOrgs} />
    </section>
  )
}

export default NotificationsInboxColumn
