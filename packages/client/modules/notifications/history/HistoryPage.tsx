import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {HistoryPage_viewer$key} from '../../../__generated__/HistoryPage_viewer.graphql'
import type {useHistoryRows_query$key} from '../../../__generated__/useHistoryRows_query.graphql'
import useBreakpoint from '../../../hooks/useBreakpoint'
import useDocumentTitle from '../../../hooks/useDocumentTitle'
import {Breakpoint} from '../../../types/constEnums'
import {cn} from '../../../ui/cn'
import NotificationsPickPrompt from '../NotificationsPickPrompt'
import useNotificationsSearchStr from '../useNotificationsSearchStr'
import getSelectedHistoryItem from './getSelectedHistoryItem'
import HistoryColumn from './HistoryColumn'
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
  const isWide = useBreakpoint(Breakpoint.SIDEBAR_LEFT)
  const selectedItem = getSelectedHistoryItem(useNotificationsSearchStr('/notifications/history'))
  useDocumentTitle('History | Parabol', 'History')
  return (
    <div className='flex h-full min-h-0'>
      <h1 className='sr-only'>Notifications</h1>
      <HistoryColumn
        historyRows={historyRows}
        unreadCount={viewer.unreadNotificationCount}
        selectedItem={selectedItem}
        isWide={isWide}
      />
      <div
        className={cn(
          'sidebar-left:flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-surface-app',
          selectedItem ? 'flex' : 'hidden'
        )}
      >
        {isWide && !selectedItem && (
          <NotificationsPickPrompt message='Pick anything on the left to see it here.' />
        )}
      </div>
    </div>
  )
}

export default HistoryPage
