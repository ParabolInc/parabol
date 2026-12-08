import {useEffect} from 'react'
import useRefreshInterval from '../../../hooks/useRefreshInterval'
import {MIN} from '../../../utils/date/relativeDate'
import getNotificationRowKey from '../getNotificationRowKey'
import NotificationListRow from '../NotificationListRow'
import NotificationsListSection from '../NotificationsListSection'
import getHistorySections from './getHistorySections'
import getHistoryStatus, {HISTORY_STATUS_TEXT} from './getHistoryStatus'
import HistoryListFooter from './HistoryListFooter'
import HistoryMeetingRow from './HistoryMeetingRow'
import useCappedHistoryLoad from './useCappedHistoryLoad'
import useFocusFirstNewHistoryRow from './useFocusFirstNewHistoryRow'
import useFocusWhenLookingRunsOut from './useFocusWhenLookingRunsOut'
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
  const {sentinel, isCapped, isLookingFurtherBack, lookFurtherBack, isExhausted} =
    useCappedHistoryLoad(historyRows, rows.length)
  const focusFirstNewRowOnLoad = useFocusFirstNewHistoryRow(rows)
  const clearButtonRef = useFocusWhenLookingRunsOut(isLookingFurtherBack, hasNext, rows)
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
      <HistoryListFooter
        status={status}
        isLookingFurtherBack={isLookingFurtherBack}
        isCapped={isCapped}
        hasNext={hasNext}
        sentinel={sentinel}
        isScopeLoaded={isScopeLoaded}
        onLookFurtherBack={() => {
          focusFirstNewRowOnLoad()
          lookFurtherBack()
        }}
        onClearFilters={onClearFilters}
        clearButtonRef={clearButtonRef}
      />
    </>
  )
}

export default HistoryList
