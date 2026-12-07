import useRefreshInterval from '../../../hooks/useRefreshInterval'
import {MIN} from '../../../utils/date/relativeDate'
import getNotificationRowKey from '../getNotificationRowKey'
import NotificationListRow from '../NotificationListRow'
import NotificationsListSection from '../NotificationsListSection'
import NotificationsNoMatch from '../NotificationsNoMatch'
import getHistorySections from './getHistorySections'
import HistoryLookFurtherBack from './HistoryLookFurtherBack'
import HistoryMeetingRow from './HistoryMeetingRow'
import useCappedHistoryLoad from './useCappedHistoryLoad'
import type useHistoryRows from './useHistoryRows'

interface Props {
  historyRows: ReturnType<typeof useHistoryRows>
  selectedId: string | null
  isWide: boolean
  isFiltered: boolean
  onClearFilters: () => void
}

const quietLineClassName = 'break-words p-6 text-center text-fg-secondary text-sm'

const HistoryList = ({historyRows, selectedId, isWide, isFiltered, onClearFilters}: Props) => {
  const {rows, hasNext} = historyRows
  useRefreshInterval(MIN)
  const now = Date.now()
  const sections = getHistorySections(rows, now)
  const {sentinel, isCapped, lookFurtherBack, isExhausted} = useCappedHistoryLoad(
    historyRows,
    rows.length
  )
  const isEmpty = rows.length === 0
  const isDoneLooking = isExhausted || isCapped
  return (
    <>
      {isEmpty && !isFiltered && isExhausted && (
        <p className={quietLineClassName}>Nothing here yet</p>
      )}
      {isEmpty && isFiltered && !isDoneLooking && <p className={quietLineClassName}>Loading…</p>}
      {isEmpty && isFiltered && isDoneLooking && (
        <NotificationsNoMatch
          message='Nothing in History matches'
          clearLabel='Clear filters'
          onClear={onClearFilters}
        />
      )}
      {sections.map(({key, label, rows: sectionRows}) => (
        <NotificationsListSection key={key} heading={label}>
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
      {isCapped && hasNext && <HistoryLookFurtherBack onLookFurtherBack={lookFurtherBack} />}
      {sentinel}
    </>
  )
}

export default HistoryList
