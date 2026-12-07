import {useRef} from 'react'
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
}

const HistoryColumn = (props: Props) => {
  const {historyRows, historyFilters, scopeOptionsByKind, unreadCount, selectedRowId, isWide} =
    props
  const {scope, isScopeLoaded, refineHistory, clearHistoryFilters} = historyFilters
  const allPillRef = useRef<HTMLButtonElement>(null)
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
        isScopeLoaded={isScopeLoaded}
        allPillRef={allPillRef}
        onRefineScope={refineHistory}
      />
      <div
        role='tabpanel'
        id={HISTORY_PANEL_ID}
        aria-labelledby={HISTORY_TAB_ID}
        className='min-h-0 flex-1 overflow-y-auto'
      >
        <HistoryList
          key={scope.kind === 'all' ? 'all' : `${scope.kind}:${scope.id ?? ''}`}
          historyRows={historyRows}
          selectedId={selectedRowId}
          isWide={isWide}
          isFiltered={scope.kind !== 'all'}
          onClearFilters={clearFilters}
        />
      </div>
    </section>
  )
}

export default HistoryColumn
