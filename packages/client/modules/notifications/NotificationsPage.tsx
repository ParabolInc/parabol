import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {NotificationsPage_viewer$key} from '../../__generated__/NotificationsPage_viewer.graphql'
import useBreakpoint from '../../hooks/useBreakpoint'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import {Breakpoint} from '../../types/constEnums'
import NotificationsList from './NotificationsList'
import NotificationsTabs, {INBOX_PANEL_ID, INBOX_TAB_ID} from './NotificationsTabs'
import useInboxNotifications from './useInboxNotifications'

interface Props {
  viewerRef: NotificationsPage_viewer$key
}

const NotificationsPage = ({viewerRef}: Props) => {
  const viewer = useFragment(
    graphql`
      fragment NotificationsPage_viewer on User {
        ...useInboxNotifications_viewer
      }
    `,
    viewerRef
  )
  const {notifications, unreadNotificationCount} = useInboxNotifications(viewer)
  const isWide = useBreakpoint(Breakpoint.SIDEBAR_LEFT)
  useDocumentTitle('Notifications | Parabol', 'Notifications')
  return (
    <div className='flex h-full min-h-0'>
      <section className='flex min-h-0 sidebar-left:w-100 w-full sidebar-left:shrink-0 flex-col border-hairline sidebar-left:border-r bg-surface-card'>
        <h1 className='sr-only'>Notifications</h1>
        <NotificationsTabs unreadCount={unreadNotificationCount} />
        <div
          role='tabpanel'
          id={INBOX_PANEL_ID}
          aria-labelledby={INBOX_TAB_ID}
          className='min-h-0 flex-1 overflow-y-auto'
        >
          <NotificationsList notifications={notifications} selectedId={null} isWide={isWide} />
        </div>
      </section>
      <div className='sidebar-left:flex hidden min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-surface-app' />
    </div>
  )
}

export default NotificationsPage
