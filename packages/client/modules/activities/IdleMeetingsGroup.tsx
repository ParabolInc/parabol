import {useId} from 'react'
import {Checkbox} from '../../ui/Checkbox/Checkbox'
import {cn} from '../../ui/cn'
import ExpandMore from '../../ui/icons/ExpandMore'
import plural from '../../utils/plural'
import getPickCheckedState from './getPickCheckedState'
import type {IdleAgeGroup} from './groupIdleMeetingsByAge'
import IdleMeetingRow from './IdleMeetingRow'
import type {IdleMeeting} from './IdleMeetings'

interface Props {
  group: IdleAgeGroup<IdleMeeting>
  pickedIds: ReadonlySet<string>
  isLocked: boolean
  isExpanded: boolean
  onToggleExpanded: () => void
  onSetPicked: (meetingIds: readonly string[], isPicked: boolean) => void
}

const IdleMeetingsGroup = (props: Props) => {
  const {group, pickedIds, isLocked, isExpanded, onToggleExpanded, onSetPicked} = props
  const {label, meetings, summary} = group
  const rowsId = useId()
  const groupLabel = label.toLowerCase()
  const groupMeetingIds = meetings.map(({id}) => id)
  const meetingCount = groupMeetingIds.length
  const pickedCount = groupMeetingIds.filter((meetingId) => pickedIds.has(meetingId)).length
  return (
    <>
      <div role='rowgroup' aria-label={`Idle ${groupLabel}`}>
        <div role='row' className='min-h-12 border-hairline-strong border-t'>
          <div role='cell' aria-colspan={7} className='flex min-h-12 items-center gap-2.5 pr-4'>
            <span className='flex w-10 flex-none justify-center'>
              <Checkbox
                checked={getPickCheckedState(pickedCount, meetingCount)}
                disabled={isLocked}
                className='disabled:cursor-default'
                onCheckedChange={(checked) => onSetPicked(groupMeetingIds, checked === true)}
                aria-label={`Select every meeting idle ${groupLabel}`}
              />
            </span>
            <button
              type='button'
              aria-expanded={isExpanded}
              aria-controls={rowsId}
              onClick={onToggleExpanded}
              className='inline-flex cursor-pointer items-center gap-1.5 rounded-xs font-semibold text-fg-primary text-sm leading-5 focus-visible:outline-2 focus-visible:outline-accent-strong focus-visible:outline-solid focus-visible:outline-offset-2'
            >
              <ExpandMore className={cn('text-fg-muted text-xl', isExpanded && 'rotate-180')} />
              {label}
            </button>
            <span className='rounded-full bg-surface-well px-2 py-0.5 font-medium text-fg-secondary text-xs'>
              {meetingCount}
              <span className='sr-only'>{` ${plural(meetingCount, 'meeting')}`}</span>
            </span>
            <span className='ml-auto text-[13px] text-fg-secondary leading-[18px]'>
              {`${pickedCount} of ${meetingCount} picked`}
            </span>
          </div>
        </div>
        {!isExpanded && (
          <div role='row'>
            <div
              role='cell'
              aria-colspan={7}
              className='-mt-1.5 pr-4 pb-3.5 pl-23 text-[13px] text-fg-muted leading-[18px]'
            >
              {summary}
            </div>
          </div>
        )}
      </div>
      <div role='rowgroup' id={rowsId} aria-label={`Meetings idle ${groupLabel}`}>
        {isExpanded &&
          meetings.map((meeting) => {
            const isPicked = pickedIds.has(meeting.id)
            return (
              <IdleMeetingRow
                key={meeting.id}
                meetingRef={meeting}
                isPicked={isPicked}
                isLocked={isLocked}
                onToggle={() => onSetPicked([meeting.id], !isPicked)}
              />
            )
          })}
      </div>
    </>
  )
}

export default IdleMeetingsGroup
