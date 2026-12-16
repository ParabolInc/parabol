import {createContext, type PointerEvent, type RefObject} from 'react'
import type {CalendarEvent} from './meetingCalendarEvents'

interface MeetingCalendarActions {
  // while a meeting is being placed, clicks pass through other meetings to the hours under them
  isProposing: boolean
  onEditSeries: (seriesId: string) => void
  // when a click outside last closed a popover, so the same click doesn't start a meeting too
  lastDismissalRef: RefObject<number>
  startSeriesDrag: (event: CalendarEvent, e: PointerEvent<HTMLElement>) => void
  // the click that ends a drag, which mustn't open the meeting it dropped
  isDragClick: () => boolean
  movingKey: string | null
}

const MeetingCalendarContext = createContext<MeetingCalendarActions>({
  isProposing: false,
  onEditSeries: () => {},
  lastDismissalRef: {current: Number.NEGATIVE_INFINITY},
  startSeriesDrag: () => {},
  isDragClick: () => false,
  movingKey: null
})

export default MeetingCalendarContext
