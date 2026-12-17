import type {Dayjs} from 'dayjs'
import {useContext} from 'react'
import {cn} from '../../ui/cn'
import MeetingCalendarContext from './MeetingCalendarContext'
import MeetingCalendarEventButton from './MeetingCalendarEventButton'
import MeetingCalendarMoreButton from './MeetingCalendarMoreButton'
import type {CalendarEvent} from './meetingCalendarEvents'
import {getDayLeft, getDaySpanWidth} from './meetingCalendarLayout'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'

interface Props {
  days: readonly Dayjs[]
  events: readonly CalendarEvent[]
  now: Dayjs
  maxLanes: number
}

const LANE_PX = 24

const getDaySpan = ({start, end}: CalendarEvent, days: readonly Dayjs[]) => {
  const covered = days
    .map((day, idx) => ({day, idx}))
    .filter(({day}) => !day.isBefore(start, 'day') && !day.isAfter(end, 'day'))
  const first = covered[0]
  const last = covered[covered.length - 1]
  return first && last ? {firstIdx: first.idx, lastIdx: last.idx} : null
}

const MeetingCalendarAllDayRow = ({days, events, now, maxLanes}: Props) => {
  const {isProposing, focusedEventKey} = useContext(MeetingCalendarContext)
  const laneEnds: number[] = []
  const bars = events
    .flatMap((event) => {
      const span = getDaySpan(event, days)
      return span ? [{event, ...span}] : []
    })
    .toSorted(
      (a, b) =>
        Number(b.event.key === focusedEventKey) - Number(a.event.key === focusedEventKey) ||
        a.firstIdx - b.firstIdx ||
        b.lastIdx - a.lastIdx
    )
    .map((bar) => {
      const freeLane = laneEnds.findIndex((laneEnd) => laneEnd < bar.firstIdx)
      const lane = freeLane === -1 ? laneEnds.length : freeLane
      laneEnds[lane] = bar.lastIdx
      return {...bar, lane}
    })
  const hiddenBars = bars.filter(({lane}) => lane >= maxLanes)
  const shownLaneCount = Math.min(laneEnds.length, maxLanes)
  const moreLaneCount = hiddenBars.length > 0 ? 1 : 0
  return (
    <div
      className='relative border-hairline border-b'
      style={{height: Math.max(1, shownLaneCount + moreLaneCount) * LANE_PX + 6}}
    >
      {bars
        .filter(({lane}) => lane < maxLanes)
        .map(({event, firstIdx, lastIdx, lane}) => (
          <MeetingCalendarEventButton
            key={event.key}
            event={event}
            className={cn(
              'absolute truncate rounded-sm px-1.5 text-xs leading-5',
              MEETING_TYPE_INFO[event.meetingType].tint,
              MEETING_TYPE_INFO[event.meetingType].ink,
              (event.end.isBefore(now, 'day') || isProposing) && 'opacity-60'
            )}
            style={{
              left: `calc(${getDayLeft(firstIdx)} + 2px)`,
              width: `calc(${getDaySpanWidth(firstIdx, lastIdx)} - 4px)`,
              top: 3 + lane * LANE_PX,
              height: LANE_PX - 4
            }}
          >
            <span className='font-semibold'>{event.title}</span> ·{' '}
            {event.meetingId ? `In progress · ${event.teamName}` : event.teamName}
          </MeetingCalendarEventButton>
        ))}
      {days.map((day, idx) => {
        const hiddenCount = hiddenBars.filter(
          (bar) => bar.firstIdx <= idx && bar.lastIdx >= idx
        ).length
        if (hiddenCount === 0) return null
        return (
          <MeetingCalendarMoreButton
            key={day.valueOf()}
            day={day}
            hiddenCount={hiddenCount}
            dayEvents={bars
              .filter((bar) => bar.firstIdx <= idx && bar.lastIdx >= idx)
              .map(({event}) => event)}
            style={{
              left: `calc(${getDayLeft(idx)} + 2px)`,
              width: `calc(${getDaySpanWidth(idx, idx)} - 4px)`,
              top: 3 + shownLaneCount * LANE_PX,
              height: LANE_PX - 4
            }}
          />
        )
      })}
    </div>
  )
}

export default MeetingCalendarAllDayRow
