import * as Popover from '@radix-ui/react-popover'
import {Link} from '@tanstack/react-router'
import type {Dayjs} from 'dayjs'
import {type CSSProperties, useContext} from 'react'
import {cn} from '../../ui/cn'
import MeetingCalendarContext from './MeetingCalendarContext'
import type {CalendarEvent} from './meetingCalendarEvents'
import {CALENDAR_POPOVER_CLASS} from './meetingCalendarLayout'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'

interface Props {
  day: Dayjs
  hiddenCount: number
  dayEvents: readonly CalendarEvent[]
  style: CSSProperties
}

const MeetingCalendarMoreButton = ({day, hiddenCount, dayEvents, style}: Props) => {
  const {lastDismissalRef} = useContext(MeetingCalendarContext)
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type='button'
          className='absolute cursor-pointer truncate rounded-sm border-0 bg-transparent px-1.5 text-left font-semibold text-fg-secondary text-xs leading-5 hover:bg-surface-hover'
          style={style}
        >
          {hiddenCount} more
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          onPointerDownOutside={(e) => {
            lastDismissalRef.current = e.timeStamp
          }}
          side='bottom'
          align='start'
          sideOffset={4}
          collisionPadding={16}
          className={cn(
            CALENDAR_POPOVER_CLASS,
            'flex max-h-[min(24rem,var(--radix-popover-content-available-height))] w-80 flex-col'
          )}
        >
          <span className='px-4 pt-3 pb-2 font-semibold text-sm'>{day.format('dddd, MMMM D')}</span>
          <ul className='m-0 flex list-none flex-col gap-1 overflow-y-auto px-2 pb-2'>
            {dayEvents.map(({key, meetingType, title, teamName, meetingId, start}) => (
              <li key={key} className='flex items-center gap-2 rounded-md px-2 py-1.5'>
                <span
                  className={cn(
                    'size-2.5 shrink-0 rounded-sm',
                    MEETING_TYPE_INFO[meetingType].solid
                  )}
                />
                <span className='flex min-w-0 flex-1 flex-col'>
                  <span className='truncate font-semibold text-sm'>{title}</span>
                  <span className='truncate text-fg-secondary text-xs'>
                    {meetingId ? `${teamName} · since ${start.format('ddd h:mm A')}` : teamName}
                  </span>
                </span>
                {meetingId && (
                  <Link
                    to='/meet/$meetingId'
                    params={{meetingId}}
                    className='shrink-0 rounded-md px-2 py-1 font-semibold text-accent text-xs hover:bg-surface-hover'
                  >
                    Join
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

export default MeetingCalendarMoreButton
