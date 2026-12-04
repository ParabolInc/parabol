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
  const {unread, read} = sections
  if (unread.length === 0 && read.length === 0) {
    return <p className='break-words p-6 text-center text-fg-secondary text-sm'>Nothing here yet</p>
  }
  const unreadCount = unread.filter(({status}) => status === 'UNREAD').length
  return (
    <>
      {unread.length > 0 && (
        <InboxSection
          heading={unreadCount > 0 ? `Unread · ${unreadCount}` : 'Unread'}
          notifications={unread}
          selectedId={selectedId}
          isWide={isWide}
          now={now}
        />
      )}
      {read.length > 0 && (
        <InboxSection
          heading='Read · last 30 days'
          notifications={read}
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
