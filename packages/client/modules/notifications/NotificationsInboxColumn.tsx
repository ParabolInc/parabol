import {cn} from '../../ui/cn'
import NotificationsList from './NotificationsList'
import NotificationsListHeader from './NotificationsListHeader'
import {INBOX_PANEL_ID, INBOX_TAB_ID} from './NotificationsTabs'
import type {InboxView} from './useInbox'

interface Props {
  inbox: InboxView
  selectedId: string | null
  isWide: boolean
}

const NotificationsInboxColumn = ({inbox, selectedId, isWide}: Props) => (
  <section
    className={cn(
      'sidebar-left:flex min-h-0 sidebar-left:w-100 w-full sidebar-left:shrink-0 flex-col border-hairline sidebar-left:border-r bg-surface-card',
      selectedId ? 'hidden' : 'flex'
    )}
  >
    <NotificationsListHeader inbox={inbox} />
    <div
      role='tabpanel'
      id={INBOX_PANEL_ID}
      aria-labelledby={INBOX_TAB_ID}
      className='min-h-0 flex-1 overflow-y-auto'
    >
      <NotificationsList
        sections={inbox.sections}
        selectedId={selectedId}
        isWide={isWide}
        hasMoreThanCap={inbox.hasMoreThanCap}
      />
    </div>
  </section>
)

export default NotificationsInboxColumn
