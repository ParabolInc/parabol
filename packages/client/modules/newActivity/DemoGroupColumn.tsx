import type {ReactNode} from 'react'
import {Add, UnfoldMore} from '../../ui/icons'

interface Props {
  color: string
  question: string
  // only Group lets people add a card from the column
  canAdd: boolean
  children: ReactNode
}

// the Group and Vote phases' column, as GroupingKanbanColumn draws it
const DemoGroupColumn = ({color, question, canAdd, children}: Props) => (
  <div className='flex w-80 shrink-0 flex-col rounded-lg bg-surface-column'>
    <div className='flex justify-between px-3 pt-3 text-fg-primary leading-6'>
      <span className='mr-2 flex items-center font-semibold text-lg leading-6'>
        <span
          className='mr-2 size-2 min-w-2 rounded-full shadow-[0_0_0_1px_var(--color-surface-app)]'
          style={{backgroundColor: color}}
        />
        {question}
      </span>
      <span className='flex items-start text-fg-secondary'>
        {canAdd && (
          <span className='flex size-6 items-center justify-center'>
            <Add className='text-xl' />
          </span>
        )}
        <span className='ml-1 flex size-6 rotate-45 items-center justify-center'>
          <UnfoldMore className='text-xl' />
        </span>
      </span>
    </div>
    <div className='flex min-h-50 flex-col items-center px-3 py-1.5'>{children}</div>
  </div>
)

export default DemoGroupColumn
