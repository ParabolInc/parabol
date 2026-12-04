import {useEffect, useState} from 'react'
import useAtmosphere from '../../hooks/useAtmosphere'
import useFocusRescue from '../../hooks/useFocusRescue'
import {isImpersonationSession} from '../../mutations/SetNotificationStatusMutation'
import MarkAllReadButton from './MarkAllReadButton'
import NotificationsTabs from './NotificationsTabs'
import type {InboxView} from './useInbox'

interface Props {
  inbox: InboxView
}

const NotificationsListHeader = ({inbox}: Props) => {
  const {
    unreadNotificationCount,
    displayedNotifications,
    newestLoadedCreatedAt,
    releaseHeldUnreadIds
  } = inbox
  const atmosphere = useAtmosphere()
  const isMarkAllReadShown = unreadNotificationCount > 0 && !isImpersonationSession(atmosphere)
  const [hasUsedMarkAllRead, setHasUsedMarkAllRead] = useState(false)
  const isFocusHolderShown = isMarkAllReadShown || !hasUsedMarkAllRead
  const inboxTabRef = useFocusRescue<HTMLButtonElement>(isFocusHolderShown)
  useEffect(() => {
    if (!isMarkAllReadShown) setHasUsedMarkAllRead(false)
  }, [isMarkAllReadShown])
  const releaseDisplayedRows = () => releaseHeldUnreadIds(displayedNotifications.map(({id}) => id))
  return (
    <div className='flex items-center justify-between border-hairline border-b px-1'>
      <NotificationsTabs unreadCount={unreadNotificationCount} inboxTabRef={inboxTabRef} />
      <div className='flex items-center gap-1 pr-1'>
        {isMarkAllReadShown && (
          <MarkAllReadButton
            newestLoadedCreatedAt={newestLoadedCreatedAt}
            onMarkStarted={() => setHasUsedMarkAllRead(true)}
            onMarked={releaseDisplayedRows}
          />
        )}
      </div>
    </div>
  )
}

export default NotificationsListHeader
