import useRefreshInterval from '../../hooks/useRefreshInterval'
import {MIN} from '../../utils/date/relativeDate'
import getInboxReadRows, {type InboxRow} from './getInboxReadRows'
import getInboxResultsLabel from './getInboxResultsLabel'
import getInboxRowIds from './getInboxRowIds'
import type {InboxSections} from './getInboxSections'
import getNotificationRowKey from './getNotificationRowKey'
import InboxListRow from './InboxListRow'
import {INBOX_FIRST} from './inboxQueryVariables'
import NotificationsListSection from './NotificationsListSection'
import NotificationsNoMatch from './NotificationsNoMatch'
import OlderItemsInHistoryLink from './OlderItemsInHistoryLink'
import InboxPinnedSection from './support/InboxPinnedSection'
import WhatsNewCard from './whatsNew/WhatsNewCard'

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
  const readRows = getInboxReadRows(sections)
  const shownCount = getInboxRowIds(sections).length
  const renderRows = (rows: readonly InboxRow[]) =>
    rows.map((inboxRow) => (
      <li key={getNotificationRowKey(inboxRow.row)}>
        <InboxListRow inboxRow={inboxRow} selectedId={selectedId} now={now} replace={isWide} />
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
            message='Nothing in the New tab matches'
            clearLabel='Clear search and filters'
            onClear={onClearFilters}
          />
        ) : (
          <p className='break-words p-6 text-center text-fg-secondary text-sm'>Nothing here yet</p>
        ))}
      <InboxPinnedSection sections={sections} selectedId={selectedId} now={now} replace={isWide} />
      {sections.whatsNew.length > 0 && (
        <ul className='m-0 list-none p-0'>
          {sections.whatsNew.map((whatsNewEntry) => (
            <li key={whatsNewEntry.id}>
              <WhatsNewCard
                whatsNewEntry={whatsNewEntry.whatsNewEntryRef}
                isSelected={whatsNewEntry.id === selectedId}
                isHeldRead={whatsNewEntry.status === 'READ'}
                now={now}
                replace={isWide}
              />
            </li>
          ))}
        </ul>
      )}
      {sections.unread.length > 0 && (
        <NotificationsListSection heading={unreadCount > 0 ? `Unread · ${unreadCount}` : 'Unread'}>
          {renderRows(sections.unread.map((row) => ({kind: 'notification', row})))}
        </NotificationsListSection>
      )}
      {readRows.length > 0 && (
        <NotificationsListSection
          heading='Read · last 30 days'
          headingAction={
            <span className='pr-4'>
              <OlderItemsInHistoryLink />
            </span>
          }
        >
          {renderRows(readRows)}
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
