import type {KeyboardEvent, RefObject} from 'react'
import underlineTabClassName from '../../components/underlineTabClassName'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'
import getUnreadCountBadgeText from './getUnreadCountBadgeText'
import getUnreadCountLabel from './getUnreadCountLabel'
import NotificationsTabLink from './NotificationsTabLink'
import useScopeFilterSearch from './scope/useScopeFilterSearch'
import useFocusSelectedTabOnSwitch from './useFocusSelectedTabOnSwitch'

export const INBOX_TAB_ID = 'notifications-inbox-tab'
export const INBOX_PANEL_ID = 'notifications-inbox-panel'
export const HISTORY_TAB_ID = 'notifications-history-tab'
export const HISTORY_PANEL_ID = 'notifications-history-panel'

interface Props {
  selectedTab: 'inbox' | 'history'
  unreadCount: number
  selectedTabRef?: RefObject<HTMLAnchorElement | null>
}

const tabClassName = cn(
  underlineTabClassName,
  focusOutlineClassName,
  'focus-visible:-outline-offset-2 h-11 flex-none px-3 text-sm'
)

const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
  const isActivation = event.key === ' '
  const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
  if (step === 0 && !isActivation) return
  const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]'))
  const focusedIndex = tabs.findIndex((tab) => tab === document.activeElement)
  if (focusedIndex === -1) return
  event.preventDefault()
  if (isActivation) tabs[focusedIndex]?.click()
  else tabs[(focusedIndex + step + tabs.length) % tabs.length]?.focus()
}

const NotificationsTabs = ({selectedTab, unreadCount, selectedTabRef}: Props) => {
  const tabRef = useFocusSelectedTabOnSwitch(selectedTabRef)
  const isInboxSelected = selectedTab === 'inbox'
  const scopeFilterSearch = useScopeFilterSearch(
    isInboxSelected ? '/notifications' : '/notifications/history'
  )
  return (
    <div role='tablist' aria-label='Notifications' className='flex' onKeyDown={handleTabKeyDown}>
      <NotificationsTabLink
        ref={isInboxSelected ? tabRef : undefined}
        to='/notifications'
        search={isInboxSelected ? true : scopeFilterSearch}
        state={isInboxSelected ? true : {notificationsTabFocus: true}}
        activeProps={{}}
        role='tab'
        id={INBOX_TAB_ID}
        aria-controls={isInboxSelected ? INBOX_PANEL_ID : undefined}
        aria-selected={isInboxSelected}
        tabIndex={isInboxSelected ? 0 : -1}
        className={tabClassName}
      >
        Inbox
        {unreadCount > 0 && (
          <>
            <span aria-hidden> · {getUnreadCountBadgeText(unreadCount)}</span>
            <span className='sr-only'> {getUnreadCountLabel(unreadCount)}</span>
          </>
        )}
      </NotificationsTabLink>
      <NotificationsTabLink
        ref={isInboxSelected ? undefined : tabRef}
        to='/notifications/history'
        search={isInboxSelected ? scopeFilterSearch : true}
        state={isInboxSelected ? {notificationsTabFocus: true} : true}
        activeProps={{}}
        role='tab'
        id={HISTORY_TAB_ID}
        aria-controls={isInboxSelected ? undefined : HISTORY_PANEL_ID}
        aria-selected={!isInboxSelected}
        tabIndex={isInboxSelected ? -1 : 0}
        className={tabClassName}
      >
        History
      </NotificationsTabLink>
    </div>
  )
}

export default NotificationsTabs
