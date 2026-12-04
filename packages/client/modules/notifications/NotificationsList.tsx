import useRefreshInterval from '../../hooks/useRefreshInterval'
import {MIN} from '../../utils/date/relativeDate'
import type {InboxSections} from './getInboxSections'
import InboxSection from './InboxSection'
import {INBOX_FIRST} from './inboxQueryVariables'

interface Props {
  sections: InboxSections
  selectedId: string | null
  isWide: boolean
  hasMoreThanCap: boolean
}

const NotificationsList = ({sections, selectedId, isWide, hasMoreThanCap}: Props) => {
  useRefreshInterval(MIN)
  const now = Date.now()
  const unreadCount = sections.unread.filter(({status}) => status === 'UNREAD').length
  return (
    <>
      {sections.unread.length === 0 && sections.read.length === 0 && (
        <p className='break-words p-6 text-center text-fg-secondary text-sm'>Nothing here yet</p>
      )}
      {sections.unread.length > 0 && (
        <InboxSection
          heading={unreadCount > 0 ? `Unread · ${unreadCount}` : 'Unread'}
          notifications={sections.unread}
          selectedId={selectedId}
          isWide={isWide}
          now={now}
        />
      )}
      {sections.read.length > 0 && (
        <InboxSection
          heading='Read · last 30 days'
          notifications={sections.read}
          selectedId={selectedId}
          isWide={isWide}
          now={now}
        />
      )}
      {hasMoreThanCap && (
        <p className='px-4 py-3 text-center text-fg-secondary text-xs'>
          Showing your newest {INBOX_FIRST} notifications.
        </p>
      )}
    </>
  )
}

export default NotificationsList
