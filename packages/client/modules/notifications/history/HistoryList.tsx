import useLoadNextOnScrollBottom from '../../../hooks/useLoadNextOnScrollBottom'
import useRefreshInterval from '../../../hooks/useRefreshInterval'
import {MIN} from '../../../utils/date/relativeDate'
import getNotificationRowKey from '../getNotificationRowKey'
import NotificationListRow from '../NotificationListRow'
import NotificationsListSection from '../NotificationsListSection'
import getHistorySections from './getHistorySections'
import HistoryMeetingRow from './HistoryMeetingRow'
import {HISTORY_FIRST} from './historyQueryVariables'
import type useHistoryRows from './useHistoryRows'

interface Props {
  historyRows: ReturnType<typeof useHistoryRows>
  selectedId: string | null
  isWide: boolean
}

const HistoryList = ({historyRows, selectedId, isWide}: Props) => {
  const {rows, hasNext, isLoadingNext, loadNext} = historyRows
  useRefreshInterval(MIN)
  const now = Date.now()
  const sections = getHistorySections(rows, now)
  const loadNextSentinel = useLoadNextOnScrollBottom(
    {hasNext, isLoadingNext, loadNext},
    {},
    HISTORY_FIRST
  )
  return (
    <>
      {rows.length === 0 && (
        <p className='break-words p-6 text-center text-fg-secondary text-sm'>Nothing here yet</p>
      )}
      {sections.map(({label, rows: sectionRows}) => (
        <NotificationsListSection key={getNotificationRowKey(sectionRows[0]!)} heading={label}>
          {sectionRows.map((row) => (
            <li key={getNotificationRowKey(row)}>
              {row.kind === 'meeting' ? (
                <HistoryMeetingRow
                  timelineEvent={row.timelineEventRef}
                  isSelected={row.id === selectedId}
                  now={now}
                  replace={isWide}
                />
              ) : (
                <NotificationListRow
                  notification={row.notificationRef}
                  isSelected={row.id === selectedId}
                  now={now}
                  replace={isWide}
                  burst={row.burst}
                  list='history'
                />
              )}
            </li>
          ))}
        </NotificationsListSection>
      ))}
      {loadNextSentinel}
    </>
  )
}

export default HistoryList
