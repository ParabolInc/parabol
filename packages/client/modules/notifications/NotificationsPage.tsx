import {useRouterState} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useMemo, useRef} from 'react'
import {useFragment} from 'react-relay'
import type {NotificationsPage_viewer$key} from '../../__generated__/NotificationsPage_viewer.graphql'
import useBreakpoint from '../../hooks/useBreakpoint'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import {Breakpoint} from '../../types/constEnums'
import {cn} from '../../ui/cn'
import getNewestUnreadNotificationId from './getNewestUnreadNotificationId'
import getSelectedNotificationId from './getSelectedNotificationId'
import isNotificationsPageLocation from './isNotificationsPageLocation'
import NotificationsBackLink from './NotificationsBackLink'
import NotificationsCaughtUp from './NotificationsCaughtUp'
import NotificationsHotkeyHint from './NotificationsHotkeyHint'
import NotificationsList from './NotificationsList'
import NotificationsPickPrompt from './NotificationsPickPrompt'
import NotificationsTabs, {INBOX_PANEL_ID, INBOX_TAB_ID} from './NotificationsTabs'
import NotificationDetailPaneRoot from './pane/NotificationDetailPaneRoot'
import useFocusOpenedRowOnReturn from './useFocusOpenedRowOnReturn'
import useInboxNotifications from './useInboxNotifications'
import useNotificationHotkeys from './useNotificationHotkeys'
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
  const {notifications, unreadNotificationCount} = useInboxNotifications(viewer)
  const isWide = useBreakpoint(Breakpoint.SIDEBAR_LEFT)
  const selectedId = useRouterState({
    select: ({location, resolvedLocation}) =>
      getSelectedNotificationId(
        (isNotificationsPageLocation(location) ? location : resolvedLocation)?.searchStr ?? ''
      )
  })
  const isArrivalPending = useSelectNewestUnreadOnArrival({isWide, notifications})
  const notificationIds = useMemo(() => notifications.map(({id}) => id), [notifications])
  const paneRef = useRef<HTMLDivElement>(null)
  useNotificationHotkeys({notificationIds, selectedId, isWide, paneRef})
  useFocusOpenedRowOnReturn(selectedId, isWide)
  useDocumentTitle('Notifications | Parabol', 'Notifications')
  const hasUnread = getNewestUnreadNotificationId(notifications) !== null
  const isCaughtUp = isWide && !hasUnread
  const isPickPromptShown = isWide && hasUnread && !isArrivalPending
  return (
    <div className='flex h-full min-h-0'>
      <h1 className='sr-only'>Notifications</h1>
      <section
        className={cn(
          'sidebar-left:flex min-h-0 sidebar-left:w-100 w-full sidebar-left:shrink-0 flex-col border-hairline sidebar-left:border-r bg-surface-card',
          selectedId ? 'hidden' : 'flex'
        )}
      >
        <NotificationsTabs unreadCount={unreadNotificationCount} />
        <div
          role='tabpanel'
          id={INBOX_PANEL_ID}
          aria-labelledby={INBOX_TAB_ID}
          className='min-h-0 flex-1 overflow-y-auto'
        >
          <NotificationsList
            notifications={notifications}
            selectedId={selectedId}
            isWide={isWide}
          />
        </div>
      </section>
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
              <NotificationDetailPaneRoot key={selectedId} notificationId={selectedId} />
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
