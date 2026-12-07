import graphql from 'babel-plugin-relay/macro'
import {useMemo, useRef} from 'react'
import {useFragment} from 'react-relay'
import type {HistoryPage_viewer$key} from '../../../__generated__/HistoryPage_viewer.graphql'
import type {useHistoryRows_query$key} from '../../../__generated__/useHistoryRows_query.graphql'
import useBreakpoint from '../../../hooks/useBreakpoint'
import useDocumentTitle from '../../../hooks/useDocumentTitle'
import {Breakpoint} from '../../../types/constEnums'
import {isInScope} from '../filterInboxNotifications'
import getSelectedBurstRow from '../getSelectedBurstRow'
import NotificationsBackLink from '../NotificationsBackLink'
import NotificationsDetailColumn from '../NotificationsDetailColumn'
import NotificationsHotkeyHint from '../NotificationsHotkeyHint'
import NotificationsPickPrompt from '../NotificationsPickPrompt'
import useFocusBurstRowOnRegroup from '../useFocusBurstRowOnRegroup'
import useFocusOpenedRowOnReturn from '../useFocusOpenedRowOnReturn'
import useNotificationsSearchStr from '../useNotificationsSearchStr'
import getHistoryScopeOptions from './getHistoryScopeOptions'
import getSelectedHistoryItem from './getSelectedHistoryItem'
import HistoryColumn from './HistoryColumn'
import HistoryDetailPane from './HistoryDetailPane'
import useHistoryFilters from './useHistoryFilters'
import useHistoryHotkeys from './useHistoryHotkeys'
import useHistoryRows from './useHistoryRows'

interface Props {
  queryRef: useHistoryRows_query$key
  viewerRef: HistoryPage_viewer$key
}

const HistoryPage = ({queryRef, viewerRef}: Props) => {
  const viewer = useFragment(
    graphql`
      fragment HistoryPage_viewer on User {
        unreadNotificationCount
        organizations {
          id
          name
        }
        historyTeams {
          id
          name
          isArchived
          isViewerOnTeam
        }
        historyPages(first: 50) {
          id
          title
          isSyncedBlock
          access {
            viewer
          }
          team {
            name
          }
        }
      }
    `,
    viewerRef
  )
  const loadedHistory = useHistoryRows(queryRef)
  const historyFilters = useHistoryFilters()
  const {scope} = historyFilters
  const scopeOptionsByKind = useMemo(() => getHistoryScopeOptions(viewer), [viewer])
  const rows = useMemo(
    () =>
      scope.kind !== 'all' && scope.id === null
        ? loadedHistory.rows.filter((row) => isInScope(row, scope))
        : loadedHistory.rows,
    [loadedHistory.rows, scope]
  )
  const {timelineEventRefsById, leftTeamNotificationIds} = loadedHistory
  const isWide = useBreakpoint(Breakpoint.SIDEBAR_LEFT)
  const selectedItem = getSelectedHistoryItem(useNotificationsSearchStr('/notifications/history'))
  const {selectedRowId, selectedBurst} = getSelectedBurstRow(rows, selectedItem?.id ?? null)
  const paneRef = useRef<HTMLDivElement>(null)
  useHistoryHotkeys({rows, selectedRowId, isWide, paneRef})
  useFocusOpenedRowOnReturn(selectedRowId, isWide)
  useFocusBurstRowOnRegroup(selectedRowId, selectedBurst)
  useDocumentTitle('History | Parabol', 'History')
  return (
    <div className='flex h-full min-h-0'>
      <h1 className='sr-only'>Notifications</h1>
      <HistoryColumn
        historyRows={{...loadedHistory, rows}}
        historyFilters={historyFilters}
        scopeOptionsByKind={scopeOptionsByKind}
        unreadCount={viewer.unreadNotificationCount}
        selectedRowId={selectedRowId}
        isWide={isWide}
      />
      <NotificationsDetailColumn
        paneRef={paneRef}
        isOpen={!!selectedItem}
        backLink={<NotificationsBackLink to='/notifications/history' label='History' />}
        hint={<NotificationsHotkeyHint listName='History' />}
        emptyState={
          isWide && <NotificationsPickPrompt message='Pick anything on the left to see it here.' />
        }
      >
        {selectedItem && (
          <HistoryDetailPane
            selection={selectedItem}
            selectedBurst={selectedBurst}
            timelineEventRefsById={timelineEventRefsById}
            leftTeamNotificationIds={leftTeamNotificationIds}
          />
        )}
      </NotificationsDetailColumn>
    </div>
  )
}

export default HistoryPage
