import type {ReactNode} from 'react'
import {cn} from '../../ui/cn'
import filterPillClassName from '../../ui/filterPillClassName'
import {Close} from '../../ui/icons'

interface Props {
  tabs: readonly string[]
  commentCount: number
  taskCount: number
  children: ReactNode
}

const DemoDiscussionDrawer = ({tabs, commentCount, taskCount, children}: Props) => (
  <div className='flex h-full w-[360px] shrink-0 flex-col overflow-hidden border-hairline border-l bg-surface-drawer shadow-[0px_2px_4px_-1px_rgba(0,0,0,.2),0px_4px_5px_0px_rgba(0,0,0,.14),0px_1px_10px_0px_rgba(0,0,0,.12)]'>
    <div className='flex w-full shrink-0 items-center border-hairline border-b'>
      <div className='flex flex-1'>
        {tabs.map((tab, idx) => (
          <span
            key={tab}
            className='relative flex flex-1 items-center justify-center whitespace-nowrap px-4 py-3 font-semibold text-fg-secondary text-xs'
          >
            {tab}
            <span
              className={cn(
                'absolute inset-x-0 bottom-0 h-0.5 bg-accent-active',
                idx !== 0 && 'invisible'
              )}
            />
          </span>
        ))}
      </div>
      <span className='flex h-6 shrink-0 px-2'>
        <Close className='text-fg-secondary' />
      </span>
    </div>
    <div className='flex shrink-0 items-center gap-2 border-hairline border-b px-4 py-2'>
      <span
        className={cn(
          filterPillClassName,
          'border-surface-selected bg-surface-selected text-fg-selected'
        )}
      >
        All · {commentCount + taskCount}
      </span>
      <span className={filterPillClassName}>Tasks · {taskCount}</span>
    </div>
    {children}
  </div>
)

export default DemoDiscussionDrawer
