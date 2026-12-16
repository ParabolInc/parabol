import {cn} from '../../ui/cn'
import type {CalendarEvent} from './meetingCalendarEvents'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'

interface Props {
  event: CalendarEvent
  top: number
  height: number
  lane: number
  laneCount: number
}

const MeetingCalendarEventBlock = ({event, top, height, lane, laneCount}: Props) => {
  const {meetingType, title, teamName, start, isInProgress} = event
  const {ink, tint} = MEETING_TYPE_INFO[meetingType]
  return (
    <div
      className={cn(
        'absolute overflow-hidden rounded-md bg-surface-card px-1.5 py-1 text-xs leading-4',
        isInProgress && 'ring-2 ring-current ring-inset',
        ink
      )}
      style={{
        top,
        height,
        left: `calc(${(lane / laneCount) * 100}% + 2px)`,
        width: `calc(${100 / laneCount}% - 4px)`
      }}
    >
      <div className={cn('absolute inset-0', tint)} />
      <span className='relative block truncate font-semibold'>{title}</span>
      <span className='relative block truncate text-fg-secondary'>
        {isInProgress ? `In progress · ${teamName}` : `${teamName} · ${start.format('h:mm A')}`}
      </span>
    </div>
  )
}

export default MeetingCalendarEventBlock
