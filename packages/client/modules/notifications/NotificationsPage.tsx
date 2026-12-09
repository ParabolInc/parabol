import graphql from 'babel-plugin-relay/macro'
import {useRef} from 'react'
import {useFragment} from 'react-relay'
import type {NotificationsPage_viewer$key} from '../../__generated__/NotificationsPage_viewer.graphql'
import useBreakpoint from '../../hooks/useBreakpoint'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import {Breakpoint} from '../../types/constEnums'
import getSelectedNotificationId from './getSelectedNotificationId'
import NotificationsBackLink from './NotificationsBackLink'
import NotificationsCaughtUp from './NotificationsCaughtUp'
import NotificationsDetailColumn from './NotificationsDetailColumn'
import NotificationsHotkeyHint from './NotificationsHotkeyHint'
import NotificationsInboxColumn from './NotificationsInboxColumn'
import NotificationsPickPrompt from './NotificationsPickPrompt'
import NotificationDetailPaneRoot from './pane/NotificationDetailPaneRoot'
import NotificationPaneNotFound from './pane/NotificationPaneNotFound'
import useInbox from './useInbox'
import useInboxSelection from './useInboxSelection'
import useNotificationsSearchStr from './useNotificationsSearchStr'
import useSelectNewestUnreadOnArrival from './useSelectNewestUnreadOnArrival'

interface Props {
  viewerRef: NotificationsPage_viewer$key
}

const NotificationsPage = ({viewerRef}: Props) => {
  const viewer = useFragment(
    graphql`
      fragment NotificationsPage_viewer on User {
        ...useInboxNotifications_viewer
        ...useIsActivitiesEnabled_viewer
      }
    `,
    viewerRef
  )
  const isWide = useBreakpoint(Breakpoint.SIDEBAR_LEFT)
  const inbox = useInbox(viewer, getSelectedNotificationId(useNotificationsSearchStr()))
  const {displayedNotifications, hasUnread, leftTeamNotificationIds, selectedRowId, selectedBurst} =
    inbox
  const isArrivalPending = useSelectNewestUnreadOnArrival({
    isWide,
    notifications: displayedNotifications
  })
  const paneRef = useRef<HTMLDivElement>(null)
  const {selectedId} = useInboxSelection({inbox, isWide, paneRef})
  useDocumentTitle('Notifications | Parabol', 'Notifications')
  const isCaughtUp = isWide && !hasUnread
  const isPickPromptShown = isWide && hasUnread && !isArrivalPending
  return (
    <div className='flex h-full min-h-0'>
      <h1 className='sr-only'>Notifications</h1>
      <NotificationsInboxColumn inbox={inbox} selectedId={selectedRowId} isWide={isWide} />
      <NotificationsDetailColumn
        paneRef={paneRef}
        isOpen={!!selectedId}
        backLink={<NotificationsBackLink to='/notifications' label='Notifications' />}
        hint={<NotificationsHotkeyHint listName='notifications' />}
        emptyState={
          isCaughtUp ? (
            <NotificationsCaughtUp viewerRef={viewer} />
          ) : (
            isPickPromptShown && <NotificationsPickPrompt />
          )
        }
      >
        {selectedId &&
          (leftTeamNotificationIds.has(selectedId) ? (
            <NotificationPaneNotFound key={selectedId} />
          ) : (
            <NotificationDetailPaneRoot
              key={selectedId}
              notificationId={selectedId}
              burst={selectedBurst}
            />
          ))}
      </NotificationsDetailColumn>
    </div>
  )
}

export default NotificationsPage
