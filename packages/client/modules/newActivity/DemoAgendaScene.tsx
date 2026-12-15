import {motion} from 'motion/react'
import useTypedText from '../../hooks/useTypedText'
import {cn} from '../../ui/cn'
import DemoAvatar from './DemoAvatar'
import {DEMO_AGENDA_ITEMS, DEMO_AGENDA_NOTE, DEMO_PEOPLE} from './demoSampleData'

interface Props {
  step: number
}

// The team works down its agenda: someone suggests a fix and it becomes a task
const DemoAgendaScene = ({step}: Props) => {
  const [note] = useTypedText(step >= 1 ? DEMO_AGENDA_NOTE : '', {initialText: ''})
  return (
    <div className='flex h-full gap-4 p-6'>
      <ul className='m-0 flex w-56 shrink-0 list-none flex-col gap-1.5 p-0'>
        {DEMO_AGENDA_ITEMS.map((item, idx) => (
          <li
            key={item}
            className={cn(
              'flex items-center gap-2 rounded-lg border border-hairline bg-surface-card px-3 py-2 text-sm',
              idx === 0 && 'border-jade-600 font-semibold'
            )}
          >
            <DemoAvatar person={DEMO_PEOPLE[idx + 1]!} className='size-6 text-[9px]' />
            {item}
          </li>
        ))}
      </ul>
      <div className='flex min-w-0 flex-1 flex-col gap-3 rounded-xl border border-hairline bg-surface-card p-4 shadow-sm'>
        <span className='font-semibold'>{DEMO_AGENDA_ITEMS[0]}</span>
        {step >= 1 && (
          <div className='flex items-start gap-2 text-sm'>
            <DemoAvatar person={DEMO_PEOPLE[0]} className='size-6 text-[9px]' />
            <span className='min-h-5 flex-1'>{note}</span>
          </div>
        )}
        {step >= 3 && (
          <motion.div
            initial={{opacity: 0, y: 8}}
            animate={{opacity: 1, y: 0}}
            className='flex w-72 flex-col gap-1 rounded-lg border border-hairline bg-surface-card p-3 shadow-sm'
          >
            <span className='text-sm'>Move the weekly deploy to Tuesday</span>
            <span className='text-fg-secondary text-xs'>Task · {DEMO_PEOPLE[3].name}</span>
          </motion.div>
        )}
      </div>
    </div>
  )
}

export default DemoAgendaScene
