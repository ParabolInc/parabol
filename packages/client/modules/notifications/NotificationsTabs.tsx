import type {RefObject} from 'react'
import underlineTabClassName from '../../components/underlineTabClassName'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'
import getUnreadCountBadgeText from './getUnreadCountBadgeText'
import getUnreadCountLabel from './getUnreadCountLabel'

export const INBOX_TAB_ID = 'notifications-inbox-tab'
export const INBOX_PANEL_ID = 'notifications-inbox-panel'

interface Props {
  unreadCount: number
  inboxTabRef?: RefObject<HTMLButtonElement | null>
}

const tabClassName = cn(
  underlineTabClassName,
  focusOutlineClassName,
  'focus-visible:-outline-offset-2 h-11 flex-none px-3 text-sm'
)

const NotificationsTabs = ({unreadCount, inboxTabRef}: Props) => (
  <div role='tablist' aria-label='Notifications' className='flex'>
    <button
      ref={inboxTabRef}
      type='button'
      role='tab'
      id={INBOX_TAB_ID}
      aria-controls={INBOX_PANEL_ID}
      aria-selected
      tabIndex={0}
      className={tabClassName}
    >
      Inbox
      {unreadCount > 0 && (
        <>
          <span aria-hidden> · {getUnreadCountBadgeText(unreadCount)}</span>
          <span className='sr-only'> {getUnreadCountLabel(unreadCount)}</span>
        </>
      )}
    </button>
    <button
      type='button'
      role='tab'
      aria-selected={false}
      tabIndex={-1}
      disabled
      className={tabClassName}
    >
      History
    </button>
  </div>
)

export default NotificationsTabs
