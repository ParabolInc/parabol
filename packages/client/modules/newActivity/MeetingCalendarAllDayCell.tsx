import type {Dayjs} from 'dayjs'
import {cn} from '../../ui/cn'
import type {CalendarEvent} from './meetingCalendarEvents'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'

interface Props {
  events: readonly CalendarEvent[]
  day: Dayjs
}

const MAX_CHIPS = 2

// a meeting in progress shows on the day it started; a long one on every day it's open
const MeetingCalendarAllDayCell = ({events, day}: Props) => {
  const dayEvents = events.filter(({start, end, isInProgress}) =>
    isInProgress ? start.isSame(day, 'day') : !start.isAfter(day.endOf('day')) && end.isAfter(day)
  )
  const hiddenCount = dayEvents.length - MAX_CHIPS
  return (
    <div className='flex h-full min-h-9 flex-col gap-0.5 border-hairline border-b border-l p-0.5'>
      {dayEvents.slice(0, MAX_CHIPS).map(({key, meetingType, title, teamName, isInProgress}) => (
        <span
          key={key}
          className={cn(
            'truncate rounded-sm px-1.5 py-0.5 text-xs leading-4',
            MEETING_TYPE_INFO[meetingType].tint,
            MEETING_TYPE_INFO[meetingType].ink
          )}
        >
          <span className='font-semibold'>{title}</span> ·{' '}
          {isInProgress ? `In progress · ${teamName}` : teamName}
        </span>
      ))}
      {hiddenCount > 0 && (
        <span className='px-1.5 text-fg-secondary text-xs leading-4'>{hiddenCount} more</span>
      )}
    </div>
  )
}

export default MeetingCalendarAllDayCell
