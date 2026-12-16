import NotificationListRow from '../NotificationListRow'
import SupportThreadListRow from '../support/SupportThreadListRow'
import WhatsNewListRow from '../whatsNew/WhatsNewListRow'
import HistoryMeetingRow from './HistoryMeetingRow'
import type {HistoryRow} from './HistoryRow'

interface Props {
  row: HistoryRow
  isSelected: boolean
  now: number
  replace: boolean
}

const HistoryListRow = (props: Props) => {
  const {row, isSelected, now, replace} = props
  switch (row.kind) {
    case 'meeting':
      return (
        <HistoryMeetingRow
          timelineEvent={row.timelineEventRef}
          isSelected={isSelected}
          now={now}
          replace={replace}
        />
      )
    case 'whatsNew':
      return (
        <WhatsNewListRow
          whatsNewEntry={row.whatsNewEntryRef}
          isSelected={isSelected}
          now={now}
          replace={replace}
          list='history'
        />
      )
    case 'supportThread':
      return (
        <SupportThreadListRow
          thread={row.supportThreadRef}
          isSelected={isSelected}
          now={now}
          replace={replace}
        />
      )
    case 'notification':
      return (
        <NotificationListRow
          notification={row.notificationRef}
          isSelected={isSelected}
          now={now}
          replace={replace}
          burst={row.burst}
          list='history'
        />
      )
  }
}

export default HistoryListRow
