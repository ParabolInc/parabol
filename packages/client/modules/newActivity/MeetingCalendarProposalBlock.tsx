import * as Popover from '@radix-ui/react-popover'
import type {Dayjs} from 'dayjs'
import {type ReactNode, useEffect, useRef} from 'react'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import {cn} from '../../ui/cn'
import {CALENDAR_HOUR_HEIGHT, PENDING_MEETING_MINUTES} from './meetingCalendarDays'
import {CALENDAR_POPOVER_CLASS, getDayLeft, getDaySpanWidth} from './meetingCalendarLayout'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'
import useCalendarPopoverSide from './useCalendarPopoverSide'

interface Props {
  type: MeetingTypeEnum
  start: Dayjs
  dayIdx: number
  startHour: number
  onCancel: () => void
  children: ReactNode
}

// One element over the whole fortnight, so it slides to the hour clicked and its details follow.
// A click on another hour is outside the details but mustn't close them; Cancel and Escape do
const MeetingCalendarProposalBlock = (props: Props) => {
  const {type, start, dayIdx, startHour, onCancel, children} = props
  const blockRef = useRef<HTMLDivElement>(null)
  const side = useCalendarPopoverSide()
  useEffect(() => {
    blockRef.current?.scrollIntoView({block: 'nearest', inline: 'nearest', behavior: 'smooth'})
  }, [start.valueOf()])
  const {name: typeName, solid} = MEETING_TYPE_INFO[type]
  const end = start.add(PENDING_MEETING_MINUTES, 'minute')
  return (
    <Popover.Root open>
      <Popover.Anchor asChild>
        <div
          ref={blockRef}
          className={cn(
            'pointer-events-none absolute z-10 overflow-hidden rounded-md px-2 py-1 text-white text-xs leading-4 shadow-[var(--shadow-card-raised)] ring-2 ring-surface-card transition-[left,top] duration-300 ease-out motion-reduce:transition-none',
            solid
          )}
          style={{
            left: `calc(${getDayLeft(dayIdx)} + 2px)`,
            width: `calc(${getDaySpanWidth(dayIdx, dayIdx)} - 4px)`,
            top: (start.hour() + start.minute() / 60 - startHour) * CALENDAR_HOUR_HEIGHT,
            height: (PENDING_MEETING_MINUTES / 60) * CALENDAR_HOUR_HEIGHT - 2
          }}
        >
          <span className='block truncate font-semibold'>{typeName}</span>
          <span className='block truncate'>
            {start.format('h:mm')} – {end.format('h:mm A')}
          </span>
        </div>
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          aria-label={`Schedule a ${typeName}`}
          side={side}
          align='start'
          sideOffset={12}
          collisionPadding={16}
          updatePositionStrategy='always'
          onInteractOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onEscapeKeyDown={onCancel}
          className={cn(
            CALENDAR_POPOVER_CLASS,
            'max-h-(--radix-popover-content-available-height) w-80 overflow-y-auto'
          )}
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

export default MeetingCalendarProposalBlock
