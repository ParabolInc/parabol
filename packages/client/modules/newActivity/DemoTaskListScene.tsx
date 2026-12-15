import {motion} from 'motion/react'
import {cn} from '../../ui/cn'
import DemoAvatar from './DemoAvatar'
import {DEMO_PEOPLE, DEMO_TASKS} from './demoSampleData'

interface Props {
  title: string
  step: number
}

// One person walks through their tasks, and the one they finished moves to Done
const DemoTaskListScene = ({title, step}: Props) => {
  const owner = DEMO_PEOPLE[1]
  const isMoved = step >= 2
  const columns = [
    {label: 'Doing', tasks: isMoved ? DEMO_TASKS.slice(1) : DEMO_TASKS},
    {label: 'Done', tasks: isMoved ? DEMO_TASKS.slice(0, 1) : []}
  ]
  return (
    <div className='flex h-full flex-col gap-4 p-6'>
      <div className='flex items-center gap-2'>
        <DemoAvatar person={owner} className='size-7 text-[10px]' />
        <span className='font-semibold text-sm'>
          {title} · {owner.name}
        </span>
      </div>
      <div className='grid flex-1 grid-cols-2 gap-3'>
        {columns.map(({label, tasks}) => (
          <div key={label} className='flex flex-col gap-2 rounded-xl bg-surface-card/60 p-3'>
            <span className='font-semibold text-fg-secondary text-xs'>{label}</span>
            {step >= 1 &&
              tasks.map((task) => (
                <motion.div
                  key={task}
                  layout
                  layoutId={`demo-task-${task}`}
                  className={cn(
                    'rounded-lg border border-hairline bg-surface-card p-3 text-sm shadow-sm',
                    label === 'Done' && 'text-fg-secondary line-through'
                  )}
                >
                  {task}
                </motion.div>
              ))}
          </div>
        ))}
      </div>
    </div>
  )
}

export default DemoTaskListScene
