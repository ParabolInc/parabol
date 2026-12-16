import {useState} from 'react'
import meetingCalendarLoadedQuery, {
  type MeetingCalendarLoadedQuery
} from '../../__generated__/MeetingCalendarLoadedQuery.graphql'
import {useQueryLoaderNowWithRetry} from '../../hooks/useQueryLoaderNow'
import MeetingCalendar from './MeetingCalendar'
import MeetingCalendarLoaded from './MeetingCalendarLoaded'
import type {PendingMeeting} from './pendingMeeting'

interface Props {
  pending: PendingMeeting | null
  onPendingChange: (pending: PendingMeeting | null) => void
  onClose: () => void
}

// The view state lives here, so it survives the calendar trading its empty grid for the loaded one
const MeetingCalendarRoot = ({pending, onPendingChange, onClose}: Props) => {
  const {queryRef, retry} = useQueryLoaderNowWithRetry<MeetingCalendarLoadedQuery>(
    meetingCalendarLoadedQuery,
    {},
    {fetchPolicy: 'network-only'}
  )
  const [fortnightOffset, setFortnightOffset] = useState(0)
  const [hiddenTeamIds, setHiddenTeamIds] = useState<ReadonlySet<string>>(new Set())
  const toggleTeam = (teamId: string) => {
    setHiddenTeamIds((prev) => {
      const next = new Set(prev)
      if (next.has(teamId)) next.delete(teamId)
      else next.add(teamId)
      return next
    })
  }
  const calendarProps = {
    view: {
      fortnightOffset,
      onFortnightOffsetChange: setFortnightOffset,
      hiddenTeamIds,
      onToggleTeam: toggleTeam
    },
    pending,
    onPendingChange,
    // a scheduled series appears once the calendar refetches what's coming up
    onScheduled: () => {
      onPendingChange(null)
      retry()
    },
    onClose
  }
  return queryRef ? (
    <MeetingCalendarLoaded queryRef={queryRef} {...calendarProps} />
  ) : (
    <MeetingCalendar viewerRef={null} {...calendarProps} />
  )
}

export default MeetingCalendarRoot
