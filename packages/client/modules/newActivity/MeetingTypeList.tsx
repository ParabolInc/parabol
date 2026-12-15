import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import {cn} from '../../ui/cn'
import MeetingTypeListItem from './MeetingTypeListItem'
import {MEETING_TYPE_ORDER} from './meetingTypeInfo'

interface Props {
  selectedType: MeetingTypeEnum
  onSelectType: (type: MeetingTypeEnum) => void
  className?: string
}

// a slim rail of icons on a phone and while the demo is squeezed between 1280 and 1440, else a list
// with each type's description
const MeetingTypeList = (props: Props) => {
  const {selectedType, onSelectType, className} = props
  return (
    <nav
      aria-label='Meeting types'
      className={cn(
        'flex w-[84px] shrink-0 flex-col gap-1 overflow-y-auto border-hairline border-r p-1.5 md:w-60 md:p-3 xl:w-[84px] xl:p-1.5 min-[1440px]:w-60 min-[1440px]:p-3',
        className
      )}
    >
      {MEETING_TYPE_ORDER.map((type) => (
        <MeetingTypeListItem
          key={type}
          type={type}
          isSelected={type === selectedType}
          onSelect={() => onSelectType(type)}
        />
      ))}
    </nav>
  )
}

export default MeetingTypeList
