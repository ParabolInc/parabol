import type {Dayjs} from 'dayjs'
import type {ReactNode} from 'react'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import {cn} from '../../ui/cn'
import MeetingCalendarAllDayCell from './MeetingCalendarAllDayCell'
import MeetingCalendarDay from './MeetingCalendarDay'
import {CALENDAR_END_HOUR, CALENDAR_HOUR_HEIGHT, CALENDAR_START_HOUR} from './meetingCalendarDays'
import type {CalendarEvent} from './meetingCalendarEvents'

interface Props {
  days: readonly Dayjs[]
  events: readonly CalendarEvent[]
  now: Dayjs
  pending: {type: MeetingTypeEnum; start: Dayjs} | null
  onPickSlot: ((start: Dayjs) => void) | undefined
}

// A standup or Team Health check stays open for most of a day, and a meeting already underway
// has no set end, so both sit in the all-day row
const isAllDay = ({start, end, isInProgress}: CalendarEvent) =>
  isInProgress || end.diff(start, 'hour', true) >= 6
const endHourOf = ({start, end}: CalendarEvent) =>
  end.isSame(start, 'day') ? Math.ceil(end.hour() + end.minute() / 60) : 24
const MeetingCalendarGrid = ({days, events, now, pending, onPickSlot}: Props) => {
  const timedEvents = events.filter((event) => !isAllDay(event))
  const allDayEvents = events.filter(isAllDay)
  const startHour = Math.min(CALENDAR_START_HOUR, ...timedEvents.map(({start}) => start.hour()))
  const endHour = Math.max(CALENDAR_END_HOUR, ...timedEvents.map(endHourOf))
  const hours = Array.from({length: endHour - startHour}, (_, idx) => startHour + idx)
  // Friday and the next Monday are set apart, so the two weeks read as two
  const eachDay = (row: string, render: (day: Dayjs) => ReactNode) =>
    days.flatMap((day, idx) => [
      idx === 5 ? <div key={`${row}-weekend`} /> : null,
      <div key={`${row}-${day.valueOf()}`} className='min-w-0'>
        {render(day)}
      </div>
    ])
  return (
    <div className='grid min-w-[880px] grid-cols-[56px_repeat(5,minmax(0,1fr))_12px_repeat(5,minmax(0,1fr))]'>
      <div className='sticky top-0 z-10 border-hairline border-b bg-surface-card' />
      {eachDay('label', (day) => (
        <div className='sticky top-0 z-10 border-hairline border-b bg-surface-card px-2 py-2 text-sm'>
          <span className={cn(day.isSame(now, 'day') && 'font-semibold text-accent')}>
            {day.format('ddd D')}
          </span>
        </div>
      ))}
      <div className='border-hairline border-b px-2 py-1.5 text-fg-secondary text-xs'>All day</div>
      {eachDay('all-day', (day) => (
        <MeetingCalendarAllDayCell events={allDayEvents} day={day} />
      ))}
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
      {eachDay('hours', (day) => (
        <MeetingCalendarDay
          day={day}
          events={timedEvents.filter(({start}) => start.isSame(day, 'day'))}
          now={now}
          startHour={startHour}
          endHour={endHour}
          pending={pending && pending.start.isSame(day, 'day') ? pending : null}
          onPickSlot={onPickSlot}
        />
      ))}
    </div>
  )
}

export default MeetingCalendarGrid
