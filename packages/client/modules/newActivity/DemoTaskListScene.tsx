import {LayoutGroup, motion} from 'motion/react'
import {Add} from '../../ui/icons'
import DemoAvatar from './DemoAvatar'
import DemoCursor from './DemoCursor'
import DemoTaskCard, {type DemoTaskStatus} from './DemoTaskCard'
import {DEMO_PEOPLE, DEMO_TASKS} from './demoSampleData'

interface Props {
  step: number
}

const LANES: DemoTaskStatus[] = ['done', 'active', 'stuck', 'future']
const [SHIPPED_TASK = '', SHARED_TASK = '', STUCK_TASK = ''] = DEMO_TASKS

// Priya walks through her tasks, and the one she shipped moves from Active to Done (1)
const DemoTaskListScene = ({step}: Props) => {
  const owner = DEMO_PEOPLE[1]
  const tasks = [
    {text: SHIPPED_TASK, status: step >= 1 ? 'done' : 'active', created: 'Created 6 days ago'},
    {text: SHARED_TASK, status: 'active', created: 'Created 4 days ago'},
    {text: STUCK_TASK, status: 'stuck', created: 'Created 6 days ago'},
    {text: 'Audit log filters', status: 'future', created: 'Created 2 days ago'}
  ] as const
  return (
    <div className='flex h-full flex-col gap-4 py-5'>
      <div className='flex items-center gap-4 px-6'>
        <DemoAvatar person={owner} className='size-16 text-2xl' />
        <div className='flex flex-col'>
          <span className='font-semibold text-fg-primary text-lg italic leading-6'>
            Any updates with {owner.name}’s tasks?
          </span>
          <span className='text-[13px] text-fg-secondary'>
            Your turn to share! Quick updates only, please.
          </span>
        </div>
      </div>
      <LayoutGroup>
        <div className='flex min-h-0 flex-1 overflow-x-auto px-2'>
          {LANES.map((lane) => {
            const laneTasks = tasks.filter(({status}) => status === lane)
            return (
              <div key={lane} className='flex min-w-64 flex-1 flex-col'>
                <div className='flex items-center gap-2 border-hairline border-b-2 p-3 text-base leading-6'>
                  <span className='flex size-6 items-center justify-center rounded border border-hairline-strong text-fg-primary'>
                    <Add className='text-lg' />
                  </span>
                  <span className='font-semibold text-fg-primary capitalize'>{lane}</span>
                  {laneTasks.length > 0 && (
                    <span className='text-fg-muted'>{laneTasks.length}</span>
                  )}
                  {lane === 'done' && (
                    <span className='ml-auto text-fg-secondary text-sm'>Archive all</span>
                  )}
                </div>
                <div className='flex flex-col gap-3 p-3'>
                  {laneTasks.map((task) => (
                    <motion.div
                      key={task.text}
                      layoutId={`demo-task-${task.text}`}
                      transition={{layout: {duration: 0.6, ease: 'easeInOut'}}}
                      className='relative'
                    >
                      {task.text === SHIPPED_TASK && step <= 1 && (
                        <DemoCursor person={owner} className='top-9 left-28' />
                      )}
                      <DemoTaskCard
                        text={task.text}
                        status={task.status}
                        owner={owner}
                        createdLabel={task.created}
                      />
                    </motion.div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </LayoutGroup>
    </div>
  )
}

export default DemoTaskListScene
