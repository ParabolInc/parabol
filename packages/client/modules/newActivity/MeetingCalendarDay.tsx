import type {Dayjs} from 'dayjs'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import {cn} from '../../ui/cn'
import MeetingCalendarEventBlock from './MeetingCalendarEventBlock'
import {CALENDAR_HOUR_HEIGHT, formatSlot, PENDING_MEETING_MINUTES} from './meetingCalendarDays'
import {type CalendarEvent, packEventLanes} from './meetingCalendarEvents'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'

interface Props {
  day: Dayjs
  events: readonly CalendarEvent[]
  now: Dayjs
  startHour: number
  endHour: number
  pending: {type: MeetingTypeEnum; start: Dayjs} | null
  onPickSlot: ((start: Dayjs) => void) | undefined
}

// a day's hours, with a button in each future hour while a meeting waits for its slot
const MeetingCalendarDay = (props: Props) => {
  const {day, events, now, startHour, endHour, pending, onPickSlot} = props
  const hours = Array.from({length: endHour - startHour}, (_, idx) => startHour + idx)
  const dayHeight = hours.length * CALENDAR_HOUR_HEIGHT
  const toTop = (time: Dayjs) =>
    (time.hour() + time.minute() / 60 - startHour) * CALENDAR_HOUR_HEIGHT
  const {placed, laneCount} = packEventLanes(events)
  return (
    <div
      className={cn(
        'relative border-hairline border-l',
        day.isBefore(now, 'day') && 'bg-surface-hover'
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
      {placed.map(({event, lane}) => {
        const top = Math.max(0, toTop(event.start))
        const bottom = Math.min(dayHeight, toTop(event.end))
        return (
          <MeetingCalendarEventBlock
            key={event.key}
            event={event}
            top={top}
            height={Math.max(20, bottom - top - 2)}
            lane={lane}
            laneCount={laneCount}
          />
        )
      })}
      {pending && (
        <div
          className={cn(
            'pointer-events-none absolute inset-x-0.5 rounded-md border-2 border-current border-dashed bg-surface-card px-1.5 py-1 text-xs leading-4 shadow-[var(--shadow-card)]',
            MEETING_TYPE_INFO[pending.type].ink
          )}
          style={{
            top: toTop(pending.start),
            height: (PENDING_MEETING_MINUTES / 60) * CALENDAR_HOUR_HEIGHT - 2
          }}
        >
          <span className='block truncate font-semibold'>
            {MEETING_TYPE_INFO[pending.type].name}
          </span>
          <span className='block truncate text-fg-secondary'>
            New · {pending.start.format('h:mm A')}
          </span>
        </div>
      )}
      {day.isSame(now, 'day') && now.hour() >= startHour && now.hour() < endHour && (
        <div
          className='pointer-events-none absolute inset-x-0 h-0.5 bg-tomato-500'
          style={{top: toTop(now)}}
        />
      )}
    </div>
  )
}

export default MeetingCalendarDay
