import graphql from 'babel-plugin-relay/macro'
import {useRef} from 'react'
import {useFragment} from 'react-relay'
import type {NotificationsPage_viewer$key} from '../../__generated__/NotificationsPage_viewer.graphql'
import useBreakpoint from '../../hooks/useBreakpoint'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import {Breakpoint} from '../../types/constEnums'
import getSelectedNotificationId from './getSelectedNotificationId'
import getSelectedWhatsNewEntryId from './getSelectedWhatsNewEntryId'
import InboxDetailPane from './InboxDetailPane'
import NotificationsBackLink from './NotificationsBackLink'
import NotificationsCaughtUp from './NotificationsCaughtUp'
import NotificationsDetailColumn from './NotificationsDetailColumn'
import NotificationsHotkeyHint from './NotificationsHotkeyHint'
import NotificationsInboxColumn from './NotificationsInboxColumn'
import NotificationsPickPrompt from './NotificationsPickPrompt'
import useInbox from './useInbox'
import useInboxSelection from './useInboxSelection'
import useNotificationsSearchStr from './useNotificationsSearchStr'
import useSelectNewestUnreadOnArrival from './useSelectNewestUnreadOnArrival'

interface Props {
  viewerRef: NotificationsPage_viewer$key
  readAfter: string
}

const NotificationsPage = ({viewerRef, readAfter}: Props) => {
  const viewer = useFragment(
    graphql`
      fragment NotificationsPage_viewer on User {
        ...useInboxNotifications_viewer
        ...useInboxWhatsNew_viewer
        ...useIsActivitiesEnabled_viewer
      }
    `,
    viewerRef
  )
  const isWide = useBreakpoint(Breakpoint.SIDEBAR_LEFT)
  const searchStr = useNotificationsSearchStr()
  const selectedNotificationId = getSelectedNotificationId(searchStr)
  const selectedWhatsNewEntryId = getSelectedWhatsNewEntryId(searchStr)
  const inbox = useInbox(viewer, selectedNotificationId ?? selectedWhatsNewEntryId, readAfter)
  const {displayedNotifications, hasUnread, leftTeamNotificationIds, selectedRowId, selectedBurst} =
    inbox
  const isArrivalPending = useSelectNewestUnreadOnArrival({
    isWide,
    notifications: displayedNotifications
  })
  const paneRef = useRef<HTMLDivElement>(null)
  useInboxSelection({inbox, isWide, paneRef})
  useDocumentTitle('Notifications | Parabol', 'Notifications')
  const isCaughtUp = isWide && !hasUnread
  const isPickPromptShown = isWide && hasUnread && !isArrivalPending
  return (
    <div className='flex h-full min-h-0'>
      <h1 className='sr-only'>Notifications</h1>
      <NotificationsInboxColumn inbox={inbox} selectedId={selectedRowId} isWide={isWide} />
      <NotificationsDetailColumn
        paneRef={paneRef}
        isOpen={!!(selectedNotificationId || selectedWhatsNewEntryId)}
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
        <InboxDetailPane
          selectedNotificationId={selectedNotificationId}
          selectedWhatsNewEntryId={selectedWhatsNewEntryId}
          selectedBurst={selectedBurst}
          leftTeamNotificationIds={leftTeamNotificationIds}
        />
      </NotificationsDetailColumn>
    </div>
  )
}

export default NotificationsPage
