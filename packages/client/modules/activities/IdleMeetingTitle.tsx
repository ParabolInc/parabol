import {Link} from '@tanstack/react-router'
import type {ComponentType, SVGProps} from 'react'
import type {MeetingTypeEnum} from '../../__generated__/IdleMeetingRow_meeting.graphql'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'
import {
  ChangeHistory,
  GroupWork,
  History,
  MonitorHeart,
  OpenInNew,
  Schedule,
  Timer
} from '../../ui/icons'
import {MeetingTypeToReadable, meetingTypeToBgClass} from '../../utils/meetings/lookups'

const meetingTypeToIcon = {
  retrospective: History,
  action: ChangeHistory,
  poker: Timer,
  teamPrompt: GroupWork,
  teamHealth: MonitorHeart
} satisfies Record<MeetingTypeEnum, ComponentType<SVGProps<SVGSVGElement>>>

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
  const MeetingTypeIcon = meetingTypeToIcon[meetingType] ?? Schedule
  const meetingTypeLabel = MeetingTypeToReadable[meetingType] ?? 'Meeting'
  return (
    <div className='flex min-w-0 items-center gap-2.5'>
      <span
        className={cn(
          'flex size-7 flex-none items-center justify-center rounded-md text-white',
          meetingTypeToBgClass[meetingType] ?? 'bg-slate-600'
        )}
      >
        <MeetingTypeIcon className='text-base' />
      </span>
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
