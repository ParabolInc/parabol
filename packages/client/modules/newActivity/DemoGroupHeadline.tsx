import {motion} from 'motion/react'
import {cn} from '../../ui/cn'

interface Props {
  // null while the group is being named
  title: string | null
  // in Vote the control sits in the strip's corner, so the title wraps around it
  hasVoteRoom: boolean
}

// a group's title strip, which grows in as the group forms
const DemoGroupHeadline = ({title, hasVoteRoom}: Props) => (
  <motion.div
    initial={{height: 0}}
    animate={{height: 'auto'}}
    transition={{duration: 0.3, ease: 'easeInOut'}}
    className='overflow-hidden rounded-t-card shadow-[inset_0_-1px_0_var(--color-hairline)]'
  >
    <div className={cn('flex py-2.5 pr-3 pl-4', hasVoteRoom && 'min-h-11')}>
      <span
        className={cn(
          'min-h-5 min-w-0 flex-1 font-semibold text-[15px] leading-5',
          !title && 'animate-pulse text-fg-muted'
        )}
      >
        {hasVoteRoom && <span className='float-right h-5 w-24' />}
        {title || 'Naming this group…'}
      </span>
    </div>
  </motion.div>
)

export default DemoGroupHeadline
