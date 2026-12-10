import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {HistoryPage_viewer$key} from '../../../__generated__/HistoryPage_viewer.graphql'
import type {NotificationScopeInput} from '../../../__generated__/HistoryRouteQuery.graphql'
import type {useHistoryPageSearch_query$key} from '../../../__generated__/useHistoryPageSearch_query.graphql'
import type {useHistoryRows_query$key} from '../../../__generated__/useHistoryRows_query.graphql'
import useBreakpoint from '../../../hooks/useBreakpoint'
import useDocumentTitle from '../../../hooks/useDocumentTitle'
import useSupportStartOrgs from '../../../hooks/useSupportStartOrgs'
import {Breakpoint} from '../../../types/constEnums'
import NotificationsBackLink from '../NotificationsBackLink'
import NotificationsDetailColumn from '../NotificationsDetailColumn'
import NotificationsHotkeyHint from '../NotificationsHotkeyHint'
import NotificationsPickPrompt from '../NotificationsPickPrompt'
import HistoryColumn from './HistoryColumn'
import HistoryDetailPane from './HistoryDetailPane'
import useHistorySelection from './useHistorySelection'
import useShownHistory from './useShownHistory'

interface Props {
  queryRef: useHistoryRows_query$key & useHistoryPageSearch_query$key
  viewerRef: HistoryPage_viewer$key
  loadedScope: NotificationScopeInput | null
}

const HistoryPage = ({queryRef, viewerRef, loadedScope}: Props) => {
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
        supportThreads {
          id
        }
        ...useSupportStartOrgs_viewer
      }
    `,
    viewerRef
  )
  const startOrgs = useSupportStartOrgs(viewer)
  const {historyRows, historyFilters, scopeOptionsByKind} = useShownHistory(
    queryRef,
    viewer,
    loadedScope
  )
  const {rows, leftTeamNotificationIds} = historyRows
  const isWide = useBreakpoint(Breakpoint.SIDEBAR_LEFT)
  const {selectedItem, selectedRowId, selectedBurst, paneRef} = useHistorySelection(
    rows,
    isWide,
    historyFilters.isScopeLoaded,
    historyFilters.shownScope
  )
  useDocumentTitle('History | Parabol', 'History')
  return (
    <div className='flex h-full min-h-0'>
      <h1 className='sr-only'>Notifications</h1>
      <HistoryColumn
        historyRows={historyRows}
        historyFilters={historyFilters}
        scopeOptionsByKind={scopeOptionsByKind}
        unreadCount={viewer.unreadNotificationCount}
        selectedRowId={selectedRowId}
        isWide={isWide}
        startOrgs={startOrgs}
      />
      <NotificationsDetailColumn
        paneRef={paneRef}
        selectedId={selectedItem?.id ?? null}
        isOpen={!!selectedItem}
        backLink={<NotificationsBackLink to='/notifications/history' label='History' />}
        hint={
          selectedItem?.kind !== 'supportThread' && <NotificationsHotkeyHint listName='History' />
        }
        emptyState={
          isWide && <NotificationsPickPrompt message='Pick anything on the left to see it here.' />
        }
      >
        {selectedItem && (
          <HistoryDetailPane
            selection={selectedItem}
            selectedBurst={selectedBurst}
            leftTeamNotificationIds={leftTeamNotificationIds}
          />
        )}
      </NotificationsDetailColumn>
    </div>
  )
}

export default HistoryPage
