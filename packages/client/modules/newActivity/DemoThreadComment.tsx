import type {ReactNode} from 'react'
import {cn} from '../../ui/cn'
import {AddReactionOutlined, MoreVert} from '../../ui/icons'
import DemoAvatar from './DemoAvatar'
import type {DemoPerson} from './demoSampleData'

interface Props {
  person: DemoPerson
  subtitle: string
  isTask?: boolean
  isViewer?: boolean
  children: ReactNode
}

const DemoThreadComment = ({person, subtitle, isTask, isViewer, children}: Props) => {
  const canEdit = isViewer && !isTask
  return (
    <div className='flex w-full shrink-0'>
      <span className='flex pr-2 pl-3'>
        <DemoAvatar person={person} className='size-8 text-[13px]' />
      </span>
      <div className={cn('flex w-[calc(100%-56px)] flex-col', isTask ? 'pb-2' : 'pb-3')}>
        <div className='flex w-full items-center justify-between pt-1 text-xs leading-3'>
          <span className='flex flex-wrap items-center'>
            <span className='max-w-[200px] truncate font-semibold text-fg-primary'>
              {person.name}
            </span>
            <span className='whitespace-pre-wrap text-fg-secondary'> {subtitle}</span>
          </span>
          <span
            className={cn(
              'flex items-center font-semibold text-fg-secondary',
              canEdit ? 'pr-2' : 'pr-8'
            )}
          >
            {!isTask && <AddReactionOutlined className='mr-1 size-[18px]' />}
            <span className='leading-6'>Reply</span>
            {canEdit && <MoreVert className='ml-1 size-5' />}
          </span>
        </div>
        {children}
      </div>
    </div>
  )
}

export default DemoThreadComment
