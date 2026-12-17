import type {Dayjs} from 'dayjs'
import type {ReactNode} from 'react'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import MeetingCalendarAgendaRow from './MeetingCalendarAgendaRow'
import type {CalendarProposalBlock} from './MeetingCalendarView'
import {resolveMeetingStart} from './meetingCalendarDays'
import type {CalendarEvent} from './meetingCalendarEvents'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'

interface Props {
  days: readonly Dayjs[]
  events: readonly CalendarEvent[]
  now: Dayjs
  proposal: CalendarProposalBlock | null
  onPickSlot: ((start: Dayjs) => void) | undefined
  footer: ReactNode
}

// Each meeting is listed once: one in progress under today, anything else under its first day here
const getListedDay = (event: CalendarEvent, days: readonly Dayjs[], now: Dayjs) => {
  const coveredDays = days.filter(
    (day) => event.start.isBefore(day.endOf('day')) && event.end.isAfter(day)
  )
  const today = event.meetingId ? coveredDays.find((day) => day.isSame(now, 'day')) : undefined
  return today ?? coveredDays[0]
}

// The fortnight as a list of days, where the grid doesn't fit. A meeting being placed comes first,
// and picks its own day and time
const MeetingCalendarAgenda = (props: Props) => {
  const {days, events, now, proposal, onPickSlot, footer} = props
  return (
    <div className='mx-auto flex max-w-160 flex-col gap-5 px-4 pt-4 pb-8'>
      {proposal ? (
        <section
          aria-label={`Schedule a ${MEETING_TYPE_INFO[proposal.type].name}`}
          className='rounded-lg border border-hairline bg-surface-raised shadow-[var(--shadow-card-raised)]'
        >
          {proposal.panel}
        </section>
      ) : (
        onPickSlot && (
          <Button
            variant='outline'
            size='md'
            onClick={() => onPickSlot(resolveMeetingStart(null, now))}
            className='self-start'
          >
            Schedule a meeting
          </Button>
        )
      )}
      {days.map((day) => {
        const dayEvents = events
          .filter((event) => getListedDay(event, days, now)?.isSame(day, 'day'))
          .toSorted((a, b) => a.start.valueOf() - b.start.valueOf())
        return (
          <section key={day.valueOf()} className='flex flex-col gap-1.5'>
            <h3
              className={cn(
                'm-0 font-semibold text-sm',
                day.isSame(now, 'day') ? 'text-accent' : day.isBefore(now, 'day') && 'text-fg-muted'
              )}
            >
              {day.format('dddd, MMM D')}
            </h3>
            {dayEvents.length > 0 ? (
              dayEvents.map((event) => (
                <MeetingCalendarAgendaRow key={event.key} event={event} now={now} />
              ))
            ) : (
              <span className='text-fg-muted text-sm'>No meetings</span>
            )}
          </section>
        )
      })}
      {footer && <div className='flex flex-wrap gap-2 border-hairline border-t pt-4'>{footer}</div>}
    </div>
  )
}

export default MeetingCalendarAgenda
