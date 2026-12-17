import type {Dayjs} from 'dayjs'
import type {ReactNode} from 'react'
import meetingCalendarBusyLoadedQuery, {
  type MeetingCalendarBusyLoadedQuery
} from '../../__generated__/MeetingCalendarBusyLoadedQuery.graphql'
import ErrorBoundary from '../../components/ErrorBoundary'
import useQueryLoaderNow from '../../hooks/useQueryLoaderNow'
import type {BusyTime} from './calendarBusyTime'
import MeetingCalendarBusyLoaded from './MeetingCalendarBusyLoaded'

interface Props {
  teamId: string
  from: Dayjs
  to: Dayjs
  children: (busyTimes: readonly BusyTime[]) => ReactNode
}

const MeetingCalendarBusyRoot = ({teamId, from, to, children}: Props) => {
  const queryRef = useQueryLoaderNow<MeetingCalendarBusyLoadedQuery>(
    meetingCalendarBusyLoadedQuery,
    {
      teamId,
      startDate: from.toISOString(),
      endDate: to.toISOString()
    }
  )
  if (!queryRef) return <>{children([])}</>
  // busy times are an overlay, so a calendar that won't answer leaves the meetings on show
  return (
    <ErrorBoundary fallback={() => children([])} resetKey={`${teamId}:${from.valueOf()}`}>
      <MeetingCalendarBusyLoaded queryRef={queryRef}>{children}</MeetingCalendarBusyLoaded>
    </ErrorBoundary>
  )
}

export default MeetingCalendarBusyRoot
