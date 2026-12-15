import {motion} from 'motion/react'
import plural from '../../utils/plural'
import DemoAvatar from './DemoAvatar'
import type {DemoPerson} from './demoSampleData'

interface Props {
  repliers: readonly DemoPerson[]
}

const AVATAR_SIZE = 24
const AVATAR_OVERLAP = 4

const DemoStandupReplyButton = ({repliers}: Props) => (
  <span className='flex items-start pt-2 font-semibold text-accent-strong leading-6'>
    {repliers.length > 0 ? (
      <>
        <span
          className='relative mr-2 min-h-6'
          style={{width: repliers.length * AVATAR_SIZE - AVATAR_OVERLAP}}
        >
          {repliers.map((person, idx) => (
            <motion.span
              key={person.initials}
              className='absolute'
              initial={{x: idx * (AVATAR_SIZE - AVATAR_OVERLAP), scale: 0, opacity: 0}}
              animate={{x: idx * (AVATAR_SIZE - AVATAR_OVERLAP), scale: 1, opacity: 1}}
              transition={{duration: 0.25, ease: 'easeIn'}}
            >
              <DemoAvatar
                person={person}
                className='size-6 border-2 border-surface-card text-[9px]'
              />
            </motion.span>
          ))}
        </span>
        {repliers.length} {plural(repliers.length, 'Reply', 'Replies')}
      </>
    ) : (
      'Reply'
    )}
  </span>
)

export default DemoStandupReplyButton
