import graphql from 'babel-plugin-relay/macro'
import {useMemo, useRef} from 'react'
import {useFragment} from 'react-relay'
import type {NotificationsPage_viewer$key} from '../../__generated__/NotificationsPage_viewer.graphql'
import useBreakpoint from '../../hooks/useBreakpoint'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import {Breakpoint} from '../../types/constEnums'
import {cn} from '../../ui/cn'
import getSelectedNotificationId from './getSelectedNotificationId'
import NotificationsBackLink from './NotificationsBackLink'
import NotificationsCaughtUp from './NotificationsCaughtUp'
import NotificationsHotkeyHint from './NotificationsHotkeyHint'
import NotificationsInboxColumn from './NotificationsInboxColumn'
import NotificationsPickPrompt from './NotificationsPickPrompt'
import NotificationDetailPaneRoot from './pane/NotificationDetailPaneRoot'
import NotificationPaneNotFound from './pane/NotificationPaneNotFound'
import useFocusBurstRowOnRegroup from './useFocusBurstRowOnRegroup'
import useFocusOpenedRowOnReturn from './useFocusOpenedRowOnReturn'
import useInbox from './useInbox'
import useNotificationHotkeys from './useNotificationHotkeys'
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
  const selectedId = getSelectedNotificationId(useNotificationsSearchStr())
  const inbox = useInbox(viewer, selectedId)
  const {displayedNotifications, hasUnread, leftTeamNotificationIds, selectedRowId, selectedBurst} =
    inbox
  const isArrivalPending = useSelectNewestUnreadOnArrival({
    isWide,
    notifications: displayedNotifications
  })
  const notificationIds = useMemo(
    () => displayedNotifications.map(({id}) => id),
    [displayedNotifications]
  )
  const paneRef = useRef<HTMLDivElement>(null)
  useNotificationHotkeys({notificationIds, selectedId: selectedRowId, isWide, paneRef})
  useFocusOpenedRowOnReturn(selectedRowId, isWide)
  useFocusBurstRowOnRegroup(selectedRowId, selectedBurst)
  useDocumentTitle('Notifications | Parabol', 'Notifications')
  const isCaughtUp = isWide && !hasUnread
  const isPickPromptShown = isWide && hasUnread && !isArrivalPending
  return (
    <div className='flex h-full min-h-0'>
      <h1 className='sr-only'>Notifications</h1>
      <NotificationsInboxColumn inbox={inbox} selectedId={selectedRowId} isWide={isWide} />
      <div
        ref={paneRef}
        className={cn(
          'sidebar-left:flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-surface-app',
          selectedId ? 'flex' : 'hidden'
        )}
      >
        {selectedId ? (
          <>
            <NotificationsBackLink />
            <div className='mx-auto flex w-full max-w-180 flex-1 flex-col px-4 sidebar-left:px-8 pt-6 sidebar-left:pt-8 pb-12 sidebar-left:pb-16'>
              {leftTeamNotificationIds.has(selectedId) ? (
                <NotificationPaneNotFound />
              ) : (
                <NotificationDetailPaneRoot
                  key={selectedId}
                  notificationId={selectedId}
                  burst={selectedBurst}
                />
              )}
              <NotificationsHotkeyHint />
            </div>
          </>
        ) : isCaughtUp ? (
          <NotificationsCaughtUp viewerRef={viewer} />
        ) : (
          isPickPromptShown && <NotificationsPickPrompt />
        )}
      </div>
    </div>
  )
}

export default NotificationsPage
