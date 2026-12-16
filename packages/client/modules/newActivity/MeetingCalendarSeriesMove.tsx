import * as Popover from '@radix-ui/react-popover'
import {useContext} from 'react'
import {cn} from '../../ui/cn'
import MeetingCalendarContext from './MeetingCalendarContext'
import MeetingCalendarMoveConfirm from './MeetingCalendarMoveConfirm'
import {CALENDAR_HOUR_HEIGHT} from './meetingCalendarDays'
import {CALENDAR_POPOVER_CLASS, getDayLeft, getDaySpanWidth} from './meetingCalendarLayout'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'
import useCalendarPopoverSide from './useCalendarPopoverSide'
import type {SeriesMove} from './useSeriesDrag'

interface Props {
  move: SeriesMove
  dayIdx: number
  startHour: number
  onClose: () => void
}

const MeetingCalendarSeriesMove = ({move, dayIdx, startHour, onClose}: Props) => {
  const {lastDismissalRef} = useContext(MeetingCalendarContext)
  const side = useCalendarPopoverSide()
  const {event, start, isDropped} = move
  const minutes = event.end.diff(event.start, 'minute')
  const {tint, ink} = MEETING_TYPE_INFO[event.meetingType]
  return (
    <Popover.Root open={isDropped}>
      <Popover.Anchor asChild>
        <div
          className={cn(
            'pointer-events-none absolute z-20 overflow-hidden rounded-md bg-surface-card px-1.5 py-1 text-xs leading-4 shadow-[var(--shadow-card-raised)] ring-2 ring-surface-card',
            ink
          )}
          style={{
            left: `calc(${getDayLeft(dayIdx)} + 2px)`,
            width: `calc(${getDaySpanWidth(dayIdx, dayIdx)} - 4px)`,
            top: (start.hour() + start.minute() / 60 - startHour) * CALENDAR_HOUR_HEIGHT,
            height: Math.max(20, (minutes / 60) * CALENDAR_HOUR_HEIGHT - 2)
          }}
        >
          <span className={cn('absolute inset-0', tint)} />
          <span className='relative block truncate font-semibold'>{event.title}</span>
          <span className='relative block truncate text-fg-secondary'>
            {start.format('h:mm')} – {start.add(minutes, 'minute').format('h:mm A')}
          </span>
        </div>
      </Popover.Anchor>
      {isDropped && (
        <Popover.Portal>
          <Popover.Content
            aria-label={`Move ${event.title}`}
            side={side}
            align='start'
            sideOffset={8}
            collisionPadding={16}
            onEscapeKeyDown={onClose}
            onPointerDownOutside={(e) => {
              lastDismissalRef.current = e.timeStamp
              onClose()
            }}
            className={cn(
              CALENDAR_POPOVER_CLASS,
              'max-h-(--radix-popover-content-available-height) overflow-y-auto'
            )}
          >
            <MeetingCalendarMoveConfirm event={event} start={start} onClose={onClose} />
          </Popover.Content>
        </Popover.Portal>
      )}
    </Popover.Root>
  )
}

export default MeetingCalendarSeriesMove
