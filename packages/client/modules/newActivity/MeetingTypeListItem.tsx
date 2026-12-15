import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import {cn} from '../../ui/cn'
import meetingTypeToIconComponent from '../../utils/meetings/meetingTypeToIconComponent'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'

interface Props {
  type: MeetingTypeEnum
  isSelected: boolean
  onSelect: () => void
}

const MeetingTypeListItem = (props: Props) => {
  const {type, isSelected, onSelect} = props
  const {name, line, ink, tint} = MEETING_TYPE_INFO[type]
  const Icon = meetingTypeToIconComponent[type]
  return (
    <button
      type='button'
      onClick={onSelect}
      aria-pressed={isSelected}
      className={cn(
        'flex w-full cursor-pointer flex-col items-center gap-1 rounded-lg border-0 bg-transparent px-1 py-2 text-center text-fg-primary hover:bg-surface-hover md:flex-row md:items-start md:gap-3 md:p-2.5 md:text-left xl:flex-col xl:items-center xl:gap-1 xl:px-1 xl:py-2 xl:text-center min-[1440px]:flex-row min-[1440px]:items-start min-[1440px]:gap-3 min-[1440px]:p-2.5 min-[1440px]:text-left',
        isSelected && tint
      )}
    >
      <span
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-lg',
          isSelected ? 'bg-surface-card' : tint,
          ink
        )}
      >
        <Icon className='text-[20px]' />
      </span>
      <span className='flex min-w-0 flex-col gap-0.5'>
        <span className='font-semibold text-[11px] leading-tight md:text-sm md:leading-5 xl:text-[11px] xl:leading-tight min-[1440px]:text-sm min-[1440px]:leading-5'>
          {name}
        </span>
        <span className='hidden text-fg-secondary text-xs leading-4 md:block xl:hidden min-[1440px]:block'>
          {line}
        </span>
      </span>
    </button>
  )
}

export default MeetingTypeListItem
