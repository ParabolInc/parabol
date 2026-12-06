import {Link} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {NotificationListRow_notification$key} from '../../__generated__/NotificationListRow_notification.graphql'
import {CALLOUT_TONE_STYLES} from '../../tiptap/extensions/callout/calloutToneStyles'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'
import CheckCircle from '../../ui/icons/CheckCircle'
import pickedRowClassName from '../../ui/pickedRowClassName'
import NotificationContentPicker from './content/NotificationContentPicker'
import getNotificationRowElementId from './getNotificationRowElementId'
import getNotificationRowMeta from './getNotificationRowMeta'
import getUnreadNotificationIds from './getUnreadNotificationIds'
import type {NotificationBurst} from './groupNotificationBursts'
import NotificationAvatar from './NotificationAvatar'

interface Props {
  notification: NotificationListRow_notification$key
  isSelected: boolean
  now: number
  replace: boolean
  burst: NotificationBurst | null
}

const NotificationListRow = (props: Props) => {
  const {notification: notificationRef, isSelected, now, replace, burst} = props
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
  const isUnread = getUnreadNotificationIds(notification, burst).length > 0
  return (
    <NotificationContentPicker notification={notification} burst={burst}>
      {({avatar, message, place, action, resolvedLabel}) => (
        <Link
          id={getNotificationRowElementId(id)}
          to='/notifications'
          search={(prev) => ({...prev, notification: id})}
          replace={replace}
          aria-current={isSelected ? 'page' : undefined}
          className={cn(
            'relative flex w-full items-start gap-3 border-hairline border-b p-3 text-left text-fg-primary hover:text-fg-primary focus:text-fg-primary',
            focusOutlineClassName,
            'focus-visible:-outline-offset-2',
            isSelected ? pickedRowClassName : 'hover:bg-surface-hover'
          )}
        >
          {isUnread && <span className='sr-only'>Unread</span>}
          <NotificationAvatar source={avatar} className='size-9' />
          <div className='min-w-0 flex-1'>
            <div className={cn('wrap-break-word text-sm leading-5', isUnread && 'font-medium')}>
              {message}
            </div>
            <div className='mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-fg-secondary leading-[18px]'>
              <span className='wrap-break-word min-w-0'>
                {getNotificationRowMeta(createdAt, place, now)}
              </span>
              {resolvedLabel ? (
                <span className='flex items-center gap-1 text-fg-primary'>
                  <CheckCircle className={cn('text-base', CALLOUT_TONE_STYLES.tip.iconClass)} />
                  {resolvedLabel}
                </span>
              ) : (
                action && (
                  <span className='font-semibold text-accent-strong'>
                    {action.shortLabel ?? action.label}
                  </span>
                )
              )}
            </div>
          </div>
          <div
            className={cn(
              'mt-1.5 size-2 shrink-0 rounded-full bg-rose-500',
              !isUnread && 'invisible'
            )}
          />
        </Link>
      )}
    </NotificationContentPicker>
  )
}

export default NotificationListRow
