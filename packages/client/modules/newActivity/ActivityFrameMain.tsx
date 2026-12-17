import type {ReactNode} from 'react'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import {cn} from '../../ui/cn'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'

interface Props {
  type: MeetingTypeEnum
  templateName: ReactNode
  actions: ReactNode
  board: ReactNode
  leading?: ReactNode
  className?: string
}

// the title row and the board, drawn in the same place whether a template is viewed or edited
const ActivityFrameMain = (props: Props) => {
  const {type, templateName, actions, board, leading, className} = props
  return (
    <div className={cn('flex min-h-0 flex-1 flex-col gap-4', className)}>
      <div className='flex min-h-9 shrink-0 items-center gap-3'>
        {leading}
        <h2 className='m-0 hidden shrink-0 font-semibold text-xl leading-7 md:block'>
          {MEETING_TYPE_INFO[type].name}
        </h2>
        <div className='flex min-w-0 flex-1'>{templateName}</div>
        {actions}
      </div>
      <div className='relative isolate min-h-0 flex-1 overflow-hidden rounded-xl border border-hairline bg-surface-app'>
        {board}
      </div>
    </div>
  )
}

export default ActivityFrameMain
