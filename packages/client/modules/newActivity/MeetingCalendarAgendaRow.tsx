import type {Dayjs} from 'dayjs'
import {cn} from '../../ui/cn'
import MeetingCalendarEventButton from './MeetingCalendarEventButton'
import {type CalendarEvent, isAllDayEvent} from './meetingCalendarEvents'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'

interface Props {
  event: CalendarEvent
  now: Dayjs
}

// one meeting in the list of days, opening the same details a block in the grid does
const MeetingCalendarAgendaRow = ({event, now}: Props) => {
  const {meetingType, title, teamName, start, end, meetingId} = event
  return (
    <MeetingCalendarEventButton
      event={event}
      className={cn(
        'flex min-h-12 w-full items-center gap-3 rounded-md bg-surface-card px-3 py-1.5 text-fg-primary [font:inherit] hover:bg-surface-hover',
        end.isBefore(now) && 'opacity-60'
      )}
    >
      <span className={cn('size-2.5 shrink-0 rounded-sm', MEETING_TYPE_INFO[meetingType].solid)} />
      <span className='w-17 shrink-0 text-fg-secondary text-xs'>
        {meetingId ? 'In progress' : isAllDayEvent(event) ? 'All day' : start.format('h:mm A')}
      </span>
      <span className='flex min-w-0 flex-1 flex-col'>
        <span className='truncate font-semibold text-sm'>{title}</span>
        <span className='truncate text-fg-secondary text-xs'>{teamName}</span>
      </span>
    </MeetingCalendarEventButton>
  )
}

export default MeetingCalendarAgendaRow
