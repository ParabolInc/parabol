import useRefreshInterval from '../../hooks/useRefreshInterval'
import {MIN} from '../../utils/date/relativeDate'
import NotificationListRow from './NotificationListRow'
import type {InboxNotification} from './useInboxNotifications'

interface Props {
  notifications: readonly InboxNotification[]
  selectedId: string | null
  isWide: boolean
}

const NotificationsList = ({notifications, selectedId, isWide}: Props) => {
  useRefreshInterval(MIN)
  const now = Date.now()
  if (notifications.length === 0) {
    return <p className='break-words p-6 text-center text-fg-secondary text-sm'>Nothing here yet</p>
  }
  return (
    <>
      {notifications.map(({id, notificationRef}) => (
        <NotificationListRow
          key={id}
          notification={notificationRef}
          isSelected={id === selectedId}
          now={now}
          replace={isWide}
        />
      ))}
    </>
  )
}

export default NotificationsList
