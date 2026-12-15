import {motion} from 'motion/react'
import {cn} from '../../ui/cn'
import {Add, Remove, ThumbUp} from '../../ui/icons'

interface Props {
  // the viewer's own votes on the group, as the meeting shows them
  count: number
  canAddVote: boolean
}

const DemoVoteControl = ({count, canAddVote}: Props) => (
  <div className='flex w-24 items-center justify-end dark:[--color-accent-strong:var(--color-sky-300)]'>
    <span
      className={cn(
        'flex size-6 items-center justify-center text-accent-strong',
        count === 0 && 'opacity-50'
      )}
    >
      <Remove />
    </span>
    <span
      className={cn(
        'flex items-center px-1 font-semibold',
        count === 0 ? 'text-fg-primary' : 'text-accent-strong'
      )}
    >
      <span className='flex size-6 items-center justify-center'>
        <ThumbUp className='text-[18px]' />
      </span>
      <motion.span
        key={count}
        initial={count ? {scale: 1.5} : false}
        animate={{scale: 1}}
        className='min-w-[1ch] text-center'
      >
        {count}
      </motion.span>
    </span>
    <span
      className={cn(
        'flex size-6 items-center justify-center text-fg-secondary',
        !canAddVote && 'opacity-50'
      )}
    >
      <Add />
    </span>
  </div>
)

export default DemoVoteControl
