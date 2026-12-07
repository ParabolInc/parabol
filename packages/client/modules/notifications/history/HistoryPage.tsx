import graphql from 'babel-plugin-relay/macro'
import {useRef} from 'react'
import {useFragment} from 'react-relay'
import type {HistoryPage_viewer$key} from '../../../__generated__/HistoryPage_viewer.graphql'
import type {useHistoryRows_query$key} from '../../../__generated__/useHistoryRows_query.graphql'
import useBreakpoint from '../../../hooks/useBreakpoint'
import useDocumentTitle from '../../../hooks/useDocumentTitle'
import {Breakpoint} from '../../../types/constEnums'
import getSelectedBurstRow from '../getSelectedBurstRow'
import NotificationsBackLink from '../NotificationsBackLink'
import NotificationsDetailColumn from '../NotificationsDetailColumn'
import NotificationsPickPrompt from '../NotificationsPickPrompt'
import useFocusBurstRowOnRegroup from '../useFocusBurstRowOnRegroup'
import useFocusOpenedRowOnReturn from '../useFocusOpenedRowOnReturn'
import useNotificationsSearchStr from '../useNotificationsSearchStr'
import getSelectedHistoryItem from './getSelectedHistoryItem'
import HistoryColumn from './HistoryColumn'
import HistoryDetailPane from './HistoryDetailPane'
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
      }
    `,
    viewerRef
  )
  const historyRows = useHistoryRows(queryRef)
  const {rows, timelineEventRefsById, leftTeamNotificationIds} = historyRows
  const isWide = useBreakpoint(Breakpoint.SIDEBAR_LEFT)
  const selectedItem = getSelectedHistoryItem(useNotificationsSearchStr('/notifications/history'))
  const {selectedRowId, selectedBurst} = getSelectedBurstRow(rows, selectedItem?.id ?? null)
  const paneRef = useRef<HTMLDivElement>(null)
  useFocusOpenedRowOnReturn(selectedRowId, isWide)
  useFocusBurstRowOnRegroup(selectedRowId, selectedBurst)
  useDocumentTitle('History | Parabol', 'History')
  return (
    <div className='flex h-full min-h-0'>
      <h1 className='sr-only'>Notifications</h1>
      <HistoryColumn
        historyRows={historyRows}
        unreadCount={viewer.unreadNotificationCount}
        selectedRowId={selectedRowId}
        isWide={isWide}
      />
      <NotificationsDetailColumn
        paneRef={paneRef}
        isOpen={!!selectedItem}
        backLink={<NotificationsBackLink to='/notifications/history' label='History' />}
        hint={null}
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
