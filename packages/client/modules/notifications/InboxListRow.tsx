import type {InboxRow} from './getInboxReadRows'
import NotificationListRow from './NotificationListRow'
import WhatsNewListRow from './whatsNew/WhatsNewListRow'

interface Props {
  inboxRow: InboxRow
  selectedId: string | null
  now: number
  replace: boolean
}

const InboxListRow = ({inboxRow, selectedId, now, replace}: Props) => {
  const isSelected = inboxRow.row.id === selectedId
  return inboxRow.kind === 'whatsNew' ? (
    <WhatsNewListRow
      whatsNewEntry={inboxRow.row.whatsNewEntryRef}
      isSelected={isSelected}
      now={now}
      replace={replace}
    />
  ) : (
    <NotificationListRow
      notification={inboxRow.row.notificationRef}
      isSelected={isSelected}
      now={now}
      replace={replace}
      burst={inboxRow.row.burst}
    />
  )
}

export default InboxListRow
