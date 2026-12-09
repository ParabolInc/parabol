import type {InboxReadRow} from './getInboxReadRows'
import NotificationListRow from './NotificationListRow'
import WhatsNewListRow from './whatsNew/WhatsNewListRow'

interface Props {
  readRow: InboxReadRow
  selectedId: string | null
  now: number
  replace: boolean
}

const InboxListRow = ({readRow, selectedId, now, replace}: Props) => {
  const isSelected = readRow.row.id === selectedId
  return readRow.kind === 'whatsNew' ? (
    <WhatsNewListRow
      whatsNewEntry={readRow.row.whatsNewEntryRef}
      isSelected={isSelected}
      now={now}
      replace={replace}
    />
  ) : (
    <NotificationListRow
      notification={readRow.row.notificationRef}
      isSelected={isSelected}
      now={now}
      replace={replace}
      burst={readRow.row.burst}
    />
  )
}

export default InboxListRow
