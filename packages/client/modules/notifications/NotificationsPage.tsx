import graphql from 'babel-plugin-relay/macro'
import {useRef} from 'react'
import {useFragment} from 'react-relay'
import type {NotificationsPage_viewer$key} from '../../__generated__/NotificationsPage_viewer.graphql'
import useBreakpoint from '../../hooks/useBreakpoint'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import useSupportStartOrgs from '../../hooks/useSupportStartOrgs'
import {Breakpoint} from '../../types/constEnums'
import InboxDetailPane from './InboxDetailPane'
import NotificationsBackLink from './NotificationsBackLink'
import NotificationsCaughtUp from './NotificationsCaughtUp'
import NotificationsDetailColumn from './NotificationsDetailColumn'
import NotificationsHotkeyHint from './NotificationsHotkeyHint'
import NotificationsInboxColumn from './NotificationsInboxColumn'
import NotificationsPickPrompt from './NotificationsPickPrompt'
import getInboxSelection from './support/getInboxSelection'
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
        id
        highestTier
        ...useInboxNotifications_viewer
        ...useInboxWhatsNew_viewer
        ...useInboxSupportThreads_viewer
        ...useIsActivitiesEnabled_viewer
        ...useSupportStartOrgs_viewer
      }
    `,
    viewerRef
  )
  const isWide = useBreakpoint(Breakpoint.SIDEBAR_LEFT)
  const selection = getInboxSelection(useNotificationsSearchStr())
  const startOrgs = useSupportStartOrgs(viewer)
  const inbox = useInbox(viewer, selection.selectedId, readAfter)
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
  const isSupportThreadShown =
    selection.supportThreadId !== null && selection.selectedId === selection.supportThreadId
  return (
    <div className='flex h-full min-h-0'>
      <h1 className='sr-only'>Notifications</h1>
      <NotificationsInboxColumn
        inbox={inbox}
        selectedId={selectedRowId}
        isWide={isWide}
        startOrgs={startOrgs}
      />
      <NotificationsDetailColumn
        paneRef={paneRef}
        selectedId={selection.selectedId}
        isOpen={selection.selectedId !== null}
        backLink={<NotificationsBackLink to='/notifications' label='Notifications' />}
        hint={!isSupportThreadShown && <NotificationsHotkeyHint listName='notifications' />}
        emptyState={
          isCaughtUp ? (
            <NotificationsCaughtUp viewerRef={viewer} />
          ) : (
            isPickPromptShown && <NotificationsPickPrompt />
          )
        }
      >
        <InboxDetailPane
          selection={selection}
          selectedBurst={selectedBurst}
          leftTeamNotificationIds={leftTeamNotificationIds}
          startOrgs={startOrgs}
          viewerId={viewer.id}
          highestTier={viewer.highestTier}
        />
      </NotificationsDetailColumn>
    </div>
  )
}

export default NotificationsPage
