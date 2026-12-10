import {Link} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {NotificationListRow_notification$key} from '../../__generated__/NotificationListRow_notification.graphql'
import {cn} from '../../ui/cn'
import relativeDate from '../../utils/date/relativeDate'
import NotificationContentPicker from './content/NotificationContentPicker'
import getNotificationRowElementId from './getNotificationRowElementId'
import getNotificationRowLinkClassName from './getNotificationRowLinkClassName'
import getSelectionSearch from './getSelectionSearch'
import getUnreadNotificationIds from './getUnreadNotificationIds'
import type {NotificationBurst} from './groupNotificationBursts'
import getHistoryRowTime from './history/getHistoryRowTime'
import NotificationAvatar from './NotificationAvatar'
import NotificationRowMeta from './NotificationRowMeta'

const pagePathByList = {
  inbox: '/notifications',
  history: '/notifications/history'
} as const

interface Props {
  notification: NotificationListRow_notification$key
  isSelected: boolean
  now: number
  replace: boolean
  burst: NotificationBurst | null
  list?: 'inbox' | 'history'
}

const NotificationListRow = (props: Props) => {
  const {notification: notificationRef, isSelected, now, replace, burst, list = 'inbox'} = props
  const notification = useFragment(
    graphql`
      fragment NotificationListRow_notification on Notification {
        id
        status
        createdAt
        ...NotificationContentPicker_notification
      }
    `,
    notificationRef
  )
  const {id, createdAt} = notification
  const isInbox = list === 'inbox'
  const isUnread = isInbox && getUnreadNotificationIds(notification, burst).length > 0
  const time = isInbox
    ? relativeDate(createdAt, {now: new Date(now)})
    : getHistoryRowTime(createdAt, now)
  return (
    <NotificationContentPicker notification={notification} burst={burst}>
      {({avatar, message, place, action, resolvedLabel}) => (
        <Link
          id={getNotificationRowElementId(id)}
          to={pagePathByList[list]}
          search={(prev) => ({...prev, ...getSelectionSearch({kind: 'notification', id})})}
          replace={replace}
          aria-current={isSelected ? 'page' : undefined}
          className={getNotificationRowLinkClassName(isSelected)}
        >
          {isUnread && <span className='sr-only'>Unread</span>}
          <NotificationAvatar source={avatar} className='size-9' />
          <div className='min-w-0 flex-1'>
            <div className={cn('wrap-break-word text-sm leading-5', isUnread && 'font-medium')}>
              {message}
            </div>
            <NotificationRowMeta
              time={time}
              place={place}
              action={isInbox ? action : null}
              resolvedLabel={isInbox ? resolvedLabel : undefined}
            />
          </div>
          {isInbox && (
            <div
              className={cn(
                'mt-1.5 size-2 shrink-0 rounded-full bg-rose-500',
                !isUnread && 'invisible'
              )}
            />
          )}
        </Link>
      )}
    </NotificationContentPicker>
  )
}

export default NotificationListRow
