import type {Dayjs} from 'dayjs'
import {useContext} from 'react'
import {cn} from '../../ui/cn'
import type {BusyTime} from './calendarBusyTime'
import MeetingCalendarContext from './MeetingCalendarContext'
import MeetingCalendarEventButton from './MeetingCalendarEventButton'
import {CALENDAR_HOUR_HEIGHT, formatSlot} from './meetingCalendarDays'
import {type CalendarEvent, packEventLanes} from './meetingCalendarEvents'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'

interface Props {
  day: Dayjs
  events: readonly CalendarEvent[]
  busyTimes: readonly BusyTime[]
  now: Dayjs
  startHour: number
  endHour: number
  onPickSlot: ((start: Dayjs) => void) | undefined
}

const QUARTER_MINUTES = [0, 15, 30, 45]
// a click this soon after a click outside closed a popover only closed it
const DISMISSAL_CLICK_MS = 500

const MeetingCalendarDay = (props: Props) => {
  const {day, events, busyTimes, now, startHour, endHour, onPickSlot} = props
  const {isProposing, lastDismissalRef, movingKey} = useContext(MeetingCalendarContext)
  const hours = Array.from({length: endHour - startHour}, (_, idx) => startHour + idx)
  const dayHeight = hours.length * CALENDAR_HOUR_HEIGHT
  const toTop = (time: Dayjs) =>
    (time.hour() + time.minute() / 60 - startHour) * CALENDAR_HOUR_HEIGHT
  const toSpan = (start: Dayjs, end: Dayjs) => {
    const top = Math.max(0, toTop(start))
    const bottom = end.isSame(start, 'day') ? Math.min(dayHeight, toTop(end)) : dayHeight
    return {top, height: Math.max(20, bottom - top - 2)}
  }
  const {placed, laneCount} = packEventLanes(events)
  return (
    <div
      data-calendar-day={day.format('YYYY-MM-DD')}
      data-start-hour={startHour}
      className={cn(
        'relative border-hairline border-l',
        day.isSame(now, 'day') && 'bg-surface-hover'
      )}
      style={{height: dayHeight}}
    >
      {hours.map((hour) => (
        <div
          key={hour}
          className='absolute inset-x-0 border-hairline border-t'
          style={{top: (hour - startHour) * CALENDAR_HOUR_HEIGHT}}
        />
      ))}
      {busyTimes.map(({key, title, start, end}) => (
        <div
          key={key}
          className='pointer-events-none absolute inset-x-0.5 overflow-hidden rounded-md border border-hairline-strong bg-surface-well px-1.5 py-0.5 text-fg-secondary text-xs leading-4'
          style={toSpan(start, end)}
        >
          {title}
        </div>
      ))}
      {onPickSlot &&
        hours.map((hour) => {
          const quarters = QUARTER_MINUTES.map((minute) => day.hour(hour).minute(minute))
          const firstOpenQuarter = quarters.find((quarter) => quarter.isAfter(now))
          if (!firstOpenQuarter) return null
          return (
            <button
              key={`slot-${hour}`}
              type='button'
              aria-label={`${isProposing ? 'Move it to' : 'Schedule a meeting at'} ${formatSlot(firstOpenQuarter)}`}
              onClick={(e) => {
                const isPointer = e.detail > 0
                if (isPointer && e.timeStamp - lastDismissalRef.current < DISMISSAL_CLICK_MS) return
                // a pointer picks the quarter hour under it; Enter picks the hour's first open one
                const {top, height} = e.currentTarget.getBoundingClientRect()
                const pointedQuarter =
                  quarters[Math.min(3, Math.floor(((e.clientY - top) / height) * 4))]
                const start = isPointer ? pointedQuarter : firstOpenQuarter
                if (start?.isAfter(now)) onPickSlot(start)
              }}
              className='absolute inset-x-0 flex cursor-pointer flex-col border-0 bg-transparent p-0'
              style={{top: toTop(day.hour(hour)), height: CALENDAR_HOUR_HEIGHT}}
            >
              {quarters.map((quarter) => (
                <span
                  key={quarter.minute()}
                  className={cn(
                    'w-full flex-1',
                    quarter.isAfter(now) ? 'hover:bg-surface-hover' : 'cursor-default'
                  )}
                />
              ))}
            </button>
          )
        })}
      {placed.map(({event, lane}) => (
        <MeetingCalendarEventButton
          key={event.key}
          event={event}
          className={cn(
            'absolute overflow-hidden rounded-md bg-surface-card px-1.5 py-1 text-xs leading-4',
            MEETING_TYPE_INFO[event.meetingType].ink,
            (event.end.isBefore(now) || isProposing) && 'opacity-60',
            event.key === movingKey && 'opacity-30'
          )}
          style={{
            ...toSpan(event.start, event.end),
            left: `calc(${(lane / laneCount) * 100}% + 2px)`,
            width: `calc(${100 / laneCount}% - 4px)`
          }}
        >
          <span className={cn('absolute inset-0', MEETING_TYPE_INFO[event.meetingType].tint)} />
          <span className='relative block truncate font-semibold'>{event.title}</span>
          <span className='relative block truncate text-fg-secondary'>
            {event.teamName} · {event.start.format('h:mm A')}
          </span>
        </MeetingCalendarEventButton>
      ))}
      {day.isSame(now, 'day') && now.hour() >= startHour && now.hour() < endHour && (
        <div
          className='pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-tomato-600'
          style={{top: toTop(now)}}
        />
      )}
    </div>
  )
}

export default MeetingCalendarDay
