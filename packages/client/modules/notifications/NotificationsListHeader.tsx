import {type RefObject, useEffect, useState} from 'react'
import useAtmosphere from '../../hooks/useAtmosphere'
import useFocusRescue from '../../hooks/useFocusRescue'
import {isImpersonationSession} from '../../mutations/SetNotificationStatusMutation'
import InboxFilterToggle from './InboxFilterToggle'
import MarkAllReadButton from './MarkAllReadButton'
import NotificationsTabs from './NotificationsTabs'
import type {InboxView} from './useInbox'

interface Props {
  inbox: InboxView
  isFilterPanelOpen: boolean
  filterPanelId: string
  filterToggleRef: RefObject<HTMLButtonElement | null>
  onToggleFilterPanel: () => void
}

const NotificationsListHeader = (props: Props) => {
  const {inbox, isFilterPanelOpen, filterPanelId, filterToggleRef, onToggleFilterPanel} = props
  const {
    unreadNotificationCount,
    isFiltered,
    displayedNotifications,
    newestLoadedCreatedAt,
    releaseHeldUnreadIds
  } = inbox
  const atmosphere = useAtmosphere()
  const hasUnreadToMark = isFiltered
    ? displayedNotifications.some(({status}) => status === 'UNREAD')
    : unreadNotificationCount > 0
  const isMarkAllReadShown = hasUnreadToMark && !isImpersonationSession(atmosphere)
  const [hasUsedMarkAllRead, setHasUsedMarkAllRead] = useState(false)
  const isFocusHolderShown = isMarkAllReadShown || !hasUsedMarkAllRead
  const inboxTabRef = useFocusRescue<HTMLButtonElement>(isFocusHolderShown)
  useEffect(() => {
    if (!isMarkAllReadShown) setHasUsedMarkAllRead(false)
  }, [isMarkAllReadShown])
  return (
    <div className='flex items-center justify-between border-hairline border-b px-1'>
      <NotificationsTabs unreadCount={unreadNotificationCount} inboxTabRef={inboxTabRef} />
      <div className='flex items-center gap-1 pr-1'>
        <InboxFilterToggle
          isOpen={isFilterPanelOpen}
          isFiltered={isFiltered}
          panelId={filterPanelId}
          toggleRef={filterToggleRef}
          onToggle={onToggleFilterPanel}
        />
        {isMarkAllReadShown && (
          <MarkAllReadButton
            isFiltered={isFiltered}
            displayedNotifications={displayedNotifications}
            newestLoadedCreatedAt={newestLoadedCreatedAt}
            onMarkStarted={() => setHasUsedMarkAllRead(true)}
            onMarked={releaseHeldUnreadIds}
          />
        )}
      </div>
    </div>
  )
}

export default NotificationsListHeader
