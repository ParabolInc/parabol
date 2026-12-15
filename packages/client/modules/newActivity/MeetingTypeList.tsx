import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import MeetingTypeListItem from './MeetingTypeListItem'
import {MEETING_TYPE_ORDER} from './meetingTypeInfo'

interface Props {
  selectedType: MeetingTypeEnum
  onSelectType: (type: MeetingTypeEnum) => void
}

// a slim rail of icons on a phone, a list with each type's description from md up
const MeetingTypeList = (props: Props) => {
  const {selectedType, onSelectType} = props
  return (
    <nav
      aria-label='Meeting types'
      className='flex w-[84px] shrink-0 flex-col gap-1 overflow-y-auto border-hairline border-r p-1.5 md:w-60 md:p-3'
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
