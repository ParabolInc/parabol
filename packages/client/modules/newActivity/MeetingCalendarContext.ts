import type {Dayjs} from 'dayjs'
import {createContext, type PointerEvent, type RefObject} from 'react'
import type {MeetingSeriesPopover_series$key} from '../../__generated__/MeetingSeriesPopover_series.graphql'
import type {MeetingSeriesPopover_team$key} from '../../__generated__/MeetingSeriesPopover_team.graphql'
import type {SeriesAction} from './MeetingCalendarSeriesActions'
import type {CalendarEvent} from './meetingCalendarEvents'

interface SeriesRefs {
  seriesRef: MeetingSeriesPopover_series$key
  teamRef: MeetingSeriesPopover_team$key
}

interface MeetingCalendarActions {
  // too narrow for the grid, so the days are a list and a meeting being placed picks its own time
  isAgenda: boolean
  pickSlot: ((start: Dayjs) => void) | undefined
  // while a meeting is being placed, clicks pass through other meetings to the hours under them
  isProposing: boolean
  getSeriesRefs: (seriesId: string) => SeriesRefs | null
  onSeriesAction: (action: SeriesAction) => void
  // when a click outside last closed a popover, so the same click doesn't start a meeting too
  lastDismissalRef: RefObject<number>
  startSeriesDrag: (event: CalendarEvent, e: PointerEvent<HTMLElement>) => void
  // the click that ends a drag, which mustn't open the meeting it dropped
  isDragClick: () => boolean
  movingKey: string | null
  // the one meeting whose details are open, which the calendar can open itself
  openEventKey: string | null
  onEventOpenChange: (event: CalendarEvent, isOpen: boolean) => void
  // the meeting the calendar opened on, kept in sight ahead of others sharing its day
  focusedEventKey: string | null
}

const MeetingCalendarContext = createContext<MeetingCalendarActions>({
  isAgenda: false,
  pickSlot: undefined,
  isProposing: false,
  getSeriesRefs: () => null,
  onSeriesAction: () => {},
  lastDismissalRef: {current: Number.NEGATIVE_INFINITY},
  startSeriesDrag: () => {},
  isDragClick: () => false,
  movingKey: null,
  openEventKey: null,
  onEventOpenChange: () => {},
  focusedEventKey: null
})

export default MeetingCalendarContext
