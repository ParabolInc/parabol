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
    <ul className='m-0 list-none p-0'>
      {notifications.map(({id, notificationRef}) => (
        <li key={id}>
          <NotificationListRow
            notification={notificationRef}
            isSelected={id === selectedId}
            now={now}
            replace={isWide}
          />
        </li>
      ))}
    </ul>
  )
}

export default NotificationsList
