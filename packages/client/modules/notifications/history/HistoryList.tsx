import {useEffect} from 'react'
import useRefreshInterval from '../../../hooks/useRefreshInterval'
import {MIN} from '../../../utils/date/relativeDate'
import getNotificationRowKey from '../getNotificationRowKey'
import NotificationListRow from '../NotificationListRow'
import NotificationsListSection from '../NotificationsListSection'
import NotificationsNoMatch from '../NotificationsNoMatch'
import getHistorySections from './getHistorySections'
import getHistoryStatus, {HISTORY_STATUS_TEXT} from './getHistoryStatus'
import HistoryLookFurtherBack from './HistoryLookFurtherBack'
import HistoryMeetingRow from './HistoryMeetingRow'
import useCappedHistoryLoad from './useCappedHistoryLoad'
import useFocusFirstNewHistoryRow from './useFocusFirstNewHistoryRow'
import type useHistoryRows from './useHistoryRows'

interface Props {
  historyRows: ReturnType<typeof useHistoryRows>
  selectedId: string | null
  isWide: boolean
  isFiltered: boolean
  isScopeLoaded: boolean
  onClearFilters: () => void
  onStatusChange: (statusText: string) => void
}

const quietLineClassName = 'break-words p-6 text-center text-fg-secondary text-sm'

const HistoryList = (props: Props) => {
  const {historyRows, selectedId, isWide, isFiltered, isScopeLoaded} = props
  const {onClearFilters, onStatusChange} = props
  const {rows, hasNext} = historyRows
  useRefreshInterval(MIN)
  const now = Date.now()
  const sections = getHistorySections(rows, now)
  const {sentinel, isCapped, lookFurtherBack, isExhausted} = useCappedHistoryLoad(
    historyRows,
    rows.length
  )
  const focusFirstNewRowOnLoad = useFocusFirstNewHistoryRow(rows)
  const isEmpty = rows.length === 0
  const isDoneLooking = isExhausted || isCapped
  const status = getHistoryStatus({isEmpty, isFiltered, isScopeLoaded, isDoneLooking})
  const statusText = status ? HISTORY_STATUS_TEXT[status] : ''
  useEffect(() => {
    onStatusChange(statusText)
    return () => onStatusChange('')
  }, [statusText, onStatusChange])
  return (
    <>
      {isEmpty && !isFiltered && isExhausted && (
        <p className={quietLineClassName}>Nothing here yet</p>
      )}
      {status === 'loading' && <p className={quietLineClassName}>{HISTORY_STATUS_TEXT.loading}</p>}
      {status === 'noMatch' && (
        <NotificationsNoMatch
          message={HISTORY_STATUS_TEXT.noMatch}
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
      {isCapped && hasNext && (
        <HistoryLookFurtherBack
          onLookFurtherBack={() => {
            focusFirstNewRowOnLoad()
            lookFurtherBack()
          }}
        />
      )}
      {isScopeLoaded && sentinel}
    </>
  )
}

export default HistoryList
