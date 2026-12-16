import type {MeetingTypeEnum} from '../__generated__/SummarySheet_meeting.graphql'
import {cn} from '../ui/cn'
import {Schedule} from '../ui/icons'
import {meetingTypeToBgClass} from '../utils/meetings/lookups'
import meetingTypeToIconComponent from '../utils/meetings/meetingTypeToIconComponent'

interface Props {
  meetingType: MeetingTypeEnum
  className?: string
  iconClassName?: string
}

const MeetingTypeIconTile = ({meetingType, className, iconClassName = 'text-base'}: Props) => {
  const MeetingTypeIcon = meetingTypeToIconComponent[meetingType] ?? Schedule
  return (
    <span
      aria-hidden
      className={cn(
        'flex flex-none items-center justify-center rounded-md text-white',
        meetingTypeToBgClass[meetingType] ?? 'bg-slate-600',
        className
      )}
    >
      <MeetingTypeIcon className={iconClassName} />
    </span>
  )
}

export default MeetingTypeIconTile
