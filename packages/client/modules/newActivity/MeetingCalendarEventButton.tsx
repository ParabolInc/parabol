import * as Popover from '@radix-ui/react-popover'
import {type CSSProperties, type ReactNode, useContext, useEffect, useRef} from 'react'
import {cn} from '../../ui/cn'
import MeetingCalendarContext from './MeetingCalendarContext'
import MeetingCalendarEventDetails from './MeetingCalendarEventDetails'
import MeetingSeriesPopover from './MeetingSeriesPopover'
import type {CalendarEvent} from './meetingCalendarEvents'
import {CALENDAR_POPOVER_CLASS} from './meetingCalendarLayout'
import useCalendarPopoverSide from './useCalendarPopoverSide'

interface Props {
  event: CalendarEvent
  className: string
  style?: CSSProperties
  children: ReactNode
}

const MeetingCalendarEventButton = ({event, className, style, children}: Props) => {
  const context = useContext(MeetingCalendarContext)
  const {isProposing, getSeriesRefs, onSeriesAction, lastDismissalRef} = context
  const {startSeriesDrag, isDragClick, isAgenda, openEventKey, onEventOpenChange} = context
  const isOpen = openEventKey === event.key
  const setIsOpen = (nextIsOpen: boolean) => onEventOpenChange(event.key, nextIsOpen)
  const buttonRef = useRef<HTMLButtonElement>(null)
  // the calendar may open a meeting's details itself, as on one scrolled out of sight
  useEffect(() => {
    if (isOpen) buttonRef.current?.scrollIntoView({block: 'nearest', inline: 'nearest'})
  }, [isOpen])
  const side = useCalendarPopoverSide()
  const seriesRefs = event.series && getSeriesRefs(event.series.id)
  return (
    <Popover.Root open={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger asChild>
        <button
          ref={buttonRef}
          type='button'
          aria-label={`${event.title}, ${event.teamName}`}
          onPointerDown={(e) => startSeriesDrag(event, e)}
          onClick={(e) => {
            if (isDragClick()) e.preventDefault()
          }}
          className={cn(
            'cursor-pointer border-0 text-left',
            className,
            isProposing && 'pointer-events-none'
          )}
          style={style}
        >
          {children}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          onPointerDownOutside={(e) => {
            lastDismissalRef.current = e.timeStamp
          }}
          side={isAgenda ? 'bottom' : side}
          align='start'
          sideOffset={8}
          collisionPadding={16}
          className={cn(
            CALENDAR_POPOVER_CLASS,
            'max-h-(--radix-popover-content-available-height) overflow-y-auto'
          )}
        >
          {seriesRefs ? (
            <MeetingSeriesPopover
              event={event}
              seriesRef={seriesRefs.seriesRef}
              teamRef={seriesRefs.teamRef}
              onClose={() => setIsOpen(false)}
              onAction={(action) => {
                setIsOpen(false)
                onSeriesAction(action)
              }}
            />
          ) : (
            <MeetingCalendarEventDetails event={event} />
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

export default MeetingCalendarEventButton
