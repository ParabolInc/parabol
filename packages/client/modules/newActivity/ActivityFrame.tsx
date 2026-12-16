import type {ComponentProps, ReactNode} from 'react'
import ActivityFrameMain from './ActivityFrameMain'

interface Props extends ComponentProps<typeof ActivityFrameMain> {
  footer?: ReactNode
  // lies over the title row and board only, so the phases below stay put while a template is edited
  editor?: ReactNode
  cover?: ReactNode
}

const ActivityFrame = (props: Props) => {
  const {footer, editor, cover, ...mainProps} = props
  return (
    <div className='relative flex min-h-0 flex-1 flex-col gap-4 p-4 md:p-6'>
      <div className='relative flex min-h-0 flex-1 flex-col'>
        <ActivityFrameMain {...mainProps} />
        {editor && (
          <div className='absolute inset-0 z-10 flex min-h-0 flex-col bg-surface-card'>
            {editor}
          </div>
        )}
      </div>
      {footer}
      {cover && (
        <div className='absolute inset-0 z-10 flex min-h-0 flex-col bg-surface-card'>{cover}</div>
      )}
    </div>
  )
}

export default ActivityFrame
