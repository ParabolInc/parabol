import {Link} from '@tanstack/react-router'
import type {MeetingTypeEnum} from '../../__generated__/IdleMeetingRow_meeting.graphql'
import MeetingTypeIconTile from '../../components/MeetingTypeIconTile'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'
import {OpenInNew} from '../../ui/icons'
import {MeetingTypeToReadable} from '../../utils/meetings/lookups'

const nameClassName = 'truncate font-semibold text-sm leading-[18px]'

interface Props {
  meetingId: string
  name: string
  meetingType: MeetingTypeEnum
  isRecurring: boolean
  isLocked: boolean
}

const IdleMeetingTitle = (props: Props) => {
  const {meetingId, name, meetingType, isRecurring, isLocked} = props
  const meetingTypeLabel = MeetingTypeToReadable[meetingType] ?? 'Meeting'
  return (
    <div className='flex min-w-0 items-center gap-2.5'>
      <MeetingTypeIconTile meetingType={meetingType} className='size-7' />
      <span className='flex min-w-0 flex-col'>
        {isLocked ? (
          <span className={cn(nameClassName, 'text-fg-primary')} title={name}>
            {name}
          </span>
        ) : (
          <Link
            to='/meet/$meetingId'
            params={{meetingId}}
            target='_blank'
            aria-label={`Open ${name} in a new tab`}
            onClick={(event) => event.stopPropagation()}
            className={cn(
              'group flex min-w-0 max-w-full items-center gap-1 self-start rounded-xs text-fg-primary hover:text-accent-strong',
              focusOutlineClassName
            )}
          >
            <span className={cn(nameClassName, 'group-hover:underline')} title={name}>
              {name}
            </span>
            <OpenInNew className='flex-none text-fg-secondary text-sm group-hover:text-accent-strong' />
          </Link>
        )}
        <span className='text-fg-secondary text-xs leading-4'>
          {isRecurring ? `${meetingTypeLabel} · Recurring` : meetingTypeLabel}
        </span>
      </span>
    </div>
  )
}

export default IdleMeetingTitle
