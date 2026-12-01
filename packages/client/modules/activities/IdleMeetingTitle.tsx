import type {ComponentType, SVGProps} from 'react'
import type {MeetingTypeEnum} from '../../__generated__/IdleMeetingRow_meeting.graphql'
import {cn} from '../../ui/cn'
import {ChangeHistory, GroupWork, History, MonitorHeart, Schedule, Timer} from '../../ui/icons'
import {MeetingTypeToReadable, meetingTypeToBgClass} from '../../utils/meetings/lookups'

const meetingTypeToIcon = {
  retrospective: History,
  action: ChangeHistory,
  poker: Timer,
  teamPrompt: GroupWork,
  teamHealth: MonitorHeart
} satisfies Record<MeetingTypeEnum, ComponentType<SVGProps<SVGSVGElement>>>

interface Props {
  name: string
  meetingType: MeetingTypeEnum
  isRecurring: boolean
}

const IdleMeetingTitle = (props: Props) => {
  const {name, meetingType, isRecurring} = props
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
        <span
          className='truncate font-semibold text-fg-primary text-sm leading-[18px]'
          title={name}
        >
          {name}
        </span>
        <span className='text-fg-secondary text-xs leading-4'>
          {isRecurring ? `${meetingTypeLabel} · Recurring` : meetingTypeLabel}
        </span>
      </span>
    </div>
  )
}

export default IdleMeetingTitle
