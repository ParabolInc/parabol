import type {ReactNode} from 'react'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'

interface Props {
  type: MeetingTypeEnum
  // the template's name, or the field that edits it
  templateName: ReactNode
  actions: ReactNode
  board: ReactNode
  footer?: ReactNode
  leading?: ReactNode
  cover?: ReactNode
}

// viewing a template and editing it share one frame, so its name and board never move
const ActivityFrame = (props: Props) => {
  const {type, templateName, actions, board, footer, leading, cover} = props
  return (
    <div className='relative flex min-h-0 flex-1 flex-col gap-4 p-4 md:p-6'>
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
      {footer}
      {cover && (
        <div className='absolute inset-0 z-10 flex min-h-0 flex-col bg-surface-card'>{cover}</div>
      )}
    </div>
  )
}

export default ActivityFrame
