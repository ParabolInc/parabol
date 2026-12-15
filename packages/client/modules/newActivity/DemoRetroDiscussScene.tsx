import {motion} from 'motion/react'
import useTypedText from '../../hooks/useTypedText'
import DemoAvatar from './DemoAvatar'
import {DEMO_PEOPLE, DEMO_RETRO} from './demoSampleData'

interface Props {
  step: number
}

// The top-voted topic gets talked through and leaves with a task
const DemoRetroDiscussScene = ({step}: Props) => {
  const [comment] = useTypedText(step >= 1 ? DEMO_RETRO.comment : '', {initialText: ''})
  return (
    <div className='flex h-full items-center justify-center gap-4 p-6'>
      <div className='flex w-60 shrink-0 flex-col gap-1.5 rounded-xl border border-hairline bg-surface-card p-3 shadow-sm'>
        <span className='flex items-center justify-between font-semibold text-sm'>
          {DEMO_RETRO.topic}
          <span className='font-normal text-fg-secondary text-xs'>3 votes</span>
        </span>
        {[DEMO_RETRO.cards[1], DEMO_RETRO.theirs].map((text) => (
          <span key={text} className='rounded-md bg-surface-well px-2 py-1.5 text-xs'>
            {text}
          </span>
        ))}
      </div>
      <div className='flex min-w-0 max-w-md flex-1 flex-col gap-3 rounded-xl border border-hairline bg-surface-card p-4 shadow-sm'>
        <span className='font-semibold text-sm'>Discussion</span>
        {step >= 1 && (
          <div className='flex items-start gap-2 text-sm'>
            <DemoAvatar person={DEMO_PEOPLE[2]} className='size-6 text-[9px]' />
            <span className='min-h-5 flex-1'>{comment}</span>
          </div>
        )}
        {step >= 3 && (
          <motion.div
            initial={{opacity: 0, y: 8}}
            animate={{opacity: 1, y: 0}}
            className='flex flex-col gap-1 rounded-lg border border-hairline bg-surface-card p-3 shadow-sm'
          >
            <span className='text-sm'>{DEMO_RETRO.task}</span>
            <span className='text-fg-secondary text-xs'>Task · {DEMO_PEOPLE[2].name}</span>
          </motion.div>
        )}
      </div>
    </div>
  )
}

export default DemoRetroDiscussScene
