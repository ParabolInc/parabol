import useRefreshInterval from '../../hooks/useRefreshInterval'
import {MIN} from '../../utils/date/relativeDate'
import getInboxResultsLabel from './getInboxResultsLabel'
import type {InboxSections} from './getInboxSections'
import getNotificationRowKey from './getNotificationRowKey'
import {INBOX_FIRST} from './inboxQueryVariables'
import NotificationListRow from './NotificationListRow'
import NotificationsListSection from './NotificationsListSection'
import NotificationsNoMatch from './NotificationsNoMatch'
import OlderItemsInHistoryLink from './OlderItemsInHistoryLink'
import type {InboxNotification} from './useInboxNotifications'

interface Props {
  sections: InboxSections
  selectedId: string | null
  isWide: boolean
  hasMoreThanCap: boolean
  query: string
  isFiltered: boolean
  onClearFilters: () => void
}

const NotificationsList = (props: Props) => {
  const {sections, selectedId, isWide, hasMoreThanCap, query, isFiltered, onClearFilters} = props
  useRefreshInterval(MIN)
  const now = Date.now()
  const unreadCount = sections.unread.filter(({status}) => status === 'UNREAD').length
  const shownCount = sections.unread.length + sections.read.length
  const renderRows = (notifications: readonly InboxNotification[]) =>
    notifications.map((notification) => (
      <li key={getNotificationRowKey(notification)}>
        <NotificationListRow
          notification={notification.notificationRef}
          isSelected={notification.id === selectedId}
          now={now}
          replace={isWide}
          burst={notification.burst}
        />
      </li>
    ))
  return (
    <>
      <div role='status'>
        {isFiltered && (
          <p className='m-0 break-words px-4 pt-3 text-fg-secondary text-xs'>
            {getInboxResultsLabel(shownCount, query)}
          </p>
        )}
      </div>
      {shownCount === 0 &&
        (isFiltered ? (
          <NotificationsNoMatch
            message='Nothing in Inbox matches'
            clearLabel='Clear search and filters'
            onClear={onClearFilters}
          />
        ) : (
          <p className='break-words p-6 text-center text-fg-secondary text-sm'>Nothing here yet</p>
        ))}
      {sections.unread.length > 0 && (
        <NotificationsListSection heading={unreadCount > 0 ? `Unread · ${unreadCount}` : 'Unread'}>
          {renderRows(sections.unread)}
        </NotificationsListSection>
      )}
      {sections.read.length > 0 && (
        <NotificationsListSection
          heading='Read · last 30 days'
          headingAction={
            <span className='pr-4'>
              <OlderItemsInHistoryLink />
            </span>
          }
        >
          {renderRows(sections.read)}
        </NotificationsListSection>
      )}
      {hasMoreThanCap && (
        <p className='px-4 py-3 text-center text-fg-secondary text-xs'>
          Showing your newest {INBOX_FIRST} notifications. Older ones are in{' '}
          <OlderItemsInHistoryLink>History</OlderItemsInHistoryLink>.
        </p>
      )}
    </>
  )
}

export default NotificationsList
