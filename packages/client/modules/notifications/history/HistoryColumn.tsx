import {useRef, useState} from 'react'
import type {SupportStartOrg} from '../../../hooks/useSupportStartOrgs'
import {cn} from '../../../ui/cn'
import NotificationsListFoot from '../NotificationsListFoot'
import NotificationsTabs, {HISTORY_PANEL_ID, HISTORY_TAB_ID} from '../NotificationsTabs'
import notificationsListColumnClassName from '../notificationsListColumnClassName'
import notificationsListHeaderClassName from '../notificationsListHeaderClassName'
import type {ScopeOptionsByKind} from '../scope/ScopeFilterValue'
import HistoryFilterBar from './HistoryFilterBar'
import HistoryList from './HistoryList'
import type useShownHistory from './useShownHistory'

interface Props {
  historyRows: ReturnType<typeof useShownHistory>['historyRows']
  historyFilters: ReturnType<typeof useShownHistory>['historyFilters']
  scopeOptionsByKind: ScopeOptionsByKind
  unreadCount: number
  selectedRowId: string | null
  isWide: boolean
  startOrgs: readonly SupportStartOrg[]
}

const HistoryColumn = (props: Props) => {
  const {historyRows, historyFilters, scopeOptionsByKind, unreadCount, selectedRowId, isWide} =
    props
  const {startOrgs} = props
  const {scope, shownScope, isScopeLoaded, isSupportOffered, newestPageOptions} = historyFilters
  const {refineHistory, clearHistoryFilters, searchPages} = historyFilters
  const allPillRef = useRef<HTMLButtonElement>(null)
  const [statusText, setStatusText] = useState('')
  const clearFilters = () => {
    allPillRef.current?.focus()
    clearHistoryFilters()
  }
  return (
    <section className={notificationsListColumnClassName(!!selectedRowId)}>
      <div className={notificationsListHeaderClassName}>
        <NotificationsTabs selectedTab='history' unreadCount={unreadCount} />
      </div>
      <HistoryFilterBar
        scope={scope}
        scopeOptionsByKind={scopeOptionsByKind}
        rows={historyRows.rows}
        viewerTeamIds={historyRows.viewerTeamIds}
        newestPageOptions={newestPageOptions}
        isScopeLoaded={isScopeLoaded}
        isSupportOffered={isSupportOffered}
        allPillRef={allPillRef}
        onRefineScope={refineHistory}
        onSearchPages={searchPages}
      />
      <div
        role='tabpanel'
        id={HISTORY_PANEL_ID}
        aria-labelledby={HISTORY_TAB_ID}
        aria-busy={!isScopeLoaded || undefined}
        className={cn(
          'min-h-0 flex-1 overflow-y-auto transition-opacity',
          !isScopeLoaded && 'opacity-50 delay-200'
        )}
      >
        <div inert={!isScopeLoaded}>
          <HistoryList
            key={'id' in shownScope ? `${shownScope.kind}:${shownScope.id ?? ''}` : shownScope.kind}
            historyRows={historyRows}
            selectedId={selectedRowId}
            isWide={isWide}
            isFiltered={shownScope.kind !== 'all'}
            isSupportScope={shownScope.kind === 'support'}
            isScopeLoaded={isScopeLoaded}
            onClearFilters={clearFilters}
            onStatusChange={setStatusText}
          />
        </div>
      </div>
      <NotificationsListFoot startOrgs={startOrgs} />
      <div role='status' className='sr-only'>
        {statusText}
      </div>
    </section>
  )
}

export default HistoryColumn
