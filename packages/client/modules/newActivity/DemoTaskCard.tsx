import {cn} from '../../ui/cn'
import DemoAvatar from './DemoAvatar'
import type {DemoPerson} from './demoSampleData'

export type DemoTaskStatus = 'done' | 'active' | 'stuck' | 'future'

interface Props {
  text: string
  status: DemoTaskStatus
  owner: DemoPerson
  createdLabel: string
  className?: string
}

const STATUS_COLORS: Record<DemoTaskStatus, string> = {
  done: 'bg-grape-600',
  active: 'bg-jade-400',
  stuck: 'bg-tomato-500',
  future: 'bg-aqua-400'
}

// a task as TaskCard draws it: the status bar, when it was made, the task, and its owner
const DemoTaskCard = ({text, status, owner, createdLabel, className}: Props) => (
  <div
    className={cn(
      'relative w-full rounded bg-surface-card pt-4 shadow-[var(--shadow-card)]',
      className
    )}
  >
    <div className='flex min-h-5 flex-col pr-2 pb-1 pl-4 font-semibold text-fg-secondary text-xs leading-5'>
      <span
        className={cn(
          'mr-1 h-1 w-8 rounded-sm shadow-[var(--shadow-status-ring)] transition-colors',
          STATUS_COLORS[status]
        )}
      />
      {createdLabel}
    </div>
    <div className='min-h-11 px-4 py-0.5 text-fg-primary text-sm leading-5'>{text}</div>
    <div className='flex items-center py-2 pr-2 pl-4'>
      <DemoAvatar person={owner} className='mr-1 size-6 text-[9px]' />
      <span className='truncate font-semibold text-fg-secondary text-xs leading-6'>
        {owner.name}
      </span>
    </div>
  </div>
)

export default DemoTaskCard
