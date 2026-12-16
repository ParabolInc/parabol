import {createContext} from 'react'

interface MeetingCalendarActions {
  // while a meeting is being placed, clicks pass through other meetings to the hours under them
  isProposing: boolean
  onEditSeries: (seriesId: string) => void
}

const MeetingCalendarContext = createContext<MeetingCalendarActions>({
  isProposing: false,
  onEditSeries: () => {}
})

export default MeetingCalendarContext
