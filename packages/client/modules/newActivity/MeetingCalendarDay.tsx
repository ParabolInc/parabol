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

const MeetingCalendarDay = (props: Props) => {
  const {day, events, busyTimes, now, startHour, endHour, onPickSlot} = props
  const {isProposing} = useContext(MeetingCalendarContext)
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
        hours
          .map((hour) => day.hour(hour))
          .filter((slot) => slot.isAfter(now))
          .map((slot) => (
            <button
              key={`slot-${slot.hour()}`}
              type='button'
              aria-label={`Move it to ${formatSlot(slot)}`}
              onClick={() => onPickSlot(slot)}
              className='absolute inset-x-0 cursor-pointer border-0 bg-transparent p-0 hover:bg-surface-hover'
              style={{top: toTop(slot), height: CALENDAR_HOUR_HEIGHT}}
            />
          ))}
      {placed.map(({event, lane}) => (
        <MeetingCalendarEventButton
          key={event.key}
          event={event}
          className={cn(
            'absolute overflow-hidden rounded-md bg-surface-card px-1.5 py-1 text-xs leading-4',
            MEETING_TYPE_INFO[event.meetingType].ink,
            (event.end.isBefore(now) || isProposing) && 'opacity-60'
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
