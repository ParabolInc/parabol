import type {Dayjs} from 'dayjs'
import {type ReactNode, useEffect} from 'react'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import useEventCallback from '../../hooks/useEventCallback'
import {cn} from '../../ui/cn'
import type {BusyTime} from './calendarBusyTime'
import MeetingCalendarAllDayRow from './MeetingCalendarAllDayRow'
import MeetingCalendarDay from './MeetingCalendarDay'
import MeetingCalendarProposalBlock from './MeetingCalendarProposalBlock'
import MeetingCalendarSeriesMove from './MeetingCalendarSeriesMove'
import {
  CALENDAR_END_HOUR,
  CALENDAR_HOUR_HEIGHT,
  CALENDAR_START_HOUR,
  PENDING_MEETING_MINUTES
} from './meetingCalendarDays'
import {type CalendarEvent, isAllDayEvent} from './meetingCalendarEvents'
import {DAY_COLUMNS_CLASS} from './meetingCalendarLayout'
import type {SeriesMove} from './useSeriesDrag'

interface Proposal {
  type: MeetingTypeEnum
  start: Dayjs
  panel: ReactNode
  onCancel: () => void
}

interface Props {
  days: readonly Dayjs[]
  events: readonly CalendarEvent[]
  busyTimes: readonly BusyTime[]
  now: Dayjs
  maxAllDayLanes: number
  proposal: Proposal | null
  onPickSlot: ((start: Dayjs) => void) | undefined
  move: SeriesMove | null
  onCloseMove: () => void
}

interface TimeSpan {
  start: Dayjs
  end: Dayjs
}

const endHourOf = ({start, end}: TimeSpan) =>
  end.isSame(start, 'day') ? Math.ceil(end.hour() + end.minute() / 60) : 24

const MeetingCalendarGrid = (props: Props) => {
  const {days, events, busyTimes, now, maxAllDayLanes, proposal, onPickSlot, move} = props
  const timedEvents = events.filter((event) => !isAllDayEvent(event))
  const proposalSpan = proposal
    ? {start: proposal.start, end: proposal.start.add(PENDING_MEETING_MINUTES, 'minute')}
    : null
  const spans: TimeSpan[] = [...timedEvents, ...busyTimes, ...(proposalSpan ? [proposalSpan] : [])]
  const startHour = Math.min(CALENDAR_START_HOUR, ...spans.map(({start}) => start.hour()))
  const endHour = Math.max(CALENDAR_END_HOUR, ...spans.map(endHourOf))
  const hours = Array.from({length: endHour - startHour}, (_, idx) => startHour + idx)
  const proposalDayIdx = proposal ? days.findIndex((day) => day.isSame(proposal.start, 'day')) : -1
  const moveDayIdx = move ? days.findIndex((day) => day.isSame(move.start, 'day')) : -1
  const isProposalOffScreen = !!proposal && proposalDayIdx === -1
  const cancelProposal = useEventCallback(() => proposal?.onCancel())
  // the block's details take Escape, but on another fortnight there are none to take it
  useEffect(() => {
    if (!isProposalOffScreen) return
    const cancelOnEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancelProposal()
    }
    document.addEventListener('keydown', cancelOnEscape)
    return () => document.removeEventListener('keydown', cancelOnEscape)
  }, [isProposalOffScreen, cancelProposal])
  // Friday and the next Monday are set apart, so the two weeks read as two
  const withWeekGap = (render: (day: Dayjs) => ReactNode) =>
    days.flatMap((day, idx) => [
      idx === 5 ? <div key='weekend' /> : null,
      <div key={day.valueOf()} className='min-w-0'>
        {render(day)}
      </div>
    ])
  return (
    <div className='grid min-w-[760px] grid-cols-[56px_minmax(0,1fr)]'>
      <div className='sticky top-0 z-20 border-hairline border-b bg-surface-card' />
      <div
        className={cn(
          'sticky top-0 z-20 grid border-hairline border-b bg-surface-card py-1.5',
          DAY_COLUMNS_CLASS
        )}
      >
        {withWeekGap((day) => (
          <span
            className={cn(
              'mx-0.5 block whitespace-nowrap rounded-md px-1.5 py-1 text-sm',
              day.isSame(now, 'day')
                ? 'bg-surface-hover font-semibold text-fg-primary'
                : day.isBefore(now, 'day')
                  ? 'text-fg-muted'
                  : 'text-fg-secondary'
            )}
          >
            {day.format('ddd D')}
          </span>
        ))}
      </div>
      <div className='border-hairline border-b px-2 py-1.5 text-fg-secondary text-xs'>All day</div>
      <MeetingCalendarAllDayRow
        days={days}
        events={events.filter(isAllDayEvent)}
        now={now}
        maxLanes={maxAllDayLanes}
      />
      <div className='relative' style={{height: hours.length * CALENDAR_HOUR_HEIGHT}}>
        {hours.map((hour) => (
          <span
            key={hour}
            className='-translate-y-1/2 absolute right-2 text-fg-secondary text-xs'
            style={{top: (hour - startHour) * CALENDAR_HOUR_HEIGHT}}
          >
            {hour === startHour ? '' : now.hour(hour).format('h A')}
          </span>
        ))}
      </div>
      <div className={cn('relative', move && !move.isDropped && 'select-none')}>
        <div className={cn('grid', DAY_COLUMNS_CLASS)}>
          {withWeekGap((day) => (
            <MeetingCalendarDay
              day={day}
              events={timedEvents.filter(({start}) => start.isSame(day, 'day'))}
              busyTimes={busyTimes.filter(({start}) => start.isSame(day, 'day'))}
              now={now}
              startHour={startHour}
              endHour={endHour}
              onPickSlot={onPickSlot}
            />
          ))}
        </div>
        {proposal && proposalDayIdx !== -1 && (
          <MeetingCalendarProposalBlock
            type={proposal.type}
            start={proposal.start}
            dayIdx={proposalDayIdx}
            startHour={startHour}
            onCancel={proposal.onCancel}
          >
            {proposal.panel}
          </MeetingCalendarProposalBlock>
        )}
        {move && moveDayIdx !== -1 && (
          <MeetingCalendarSeriesMove
            move={move}
            dayIdx={moveDayIdx}
            startHour={startHour}
            onClose={props.onCloseMove}
          />
        )}
      </div>
    </div>
  )
}

export default MeetingCalendarGrid
