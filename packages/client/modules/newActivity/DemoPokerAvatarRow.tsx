import {motion} from 'motion/react'
import {PokerCards} from '../../types/constEnums'
import DemoAvatar from './DemoAvatar'
import type {DemoPerson} from './demoSampleData'

interface Props {
  people: readonly DemoPerson[]
}

// production overlaps photos by 16px; initials need their second letter in view
const AVATAR_OVERLAP = 8

const DemoPokerAvatarRow = ({people}: Props) => (
  <div className='-ml-[3px] relative flex min-h-[46px] w-full items-center'>
    {people.length === 0 && (
      <span className='pl-[3px] font-semibold text-fg-secondary text-sm leading-6'>No Votes</span>
    )}
    {people.map((person, idx) => (
      <motion.span
        key={person.initials}
        className='absolute'
        initial={{x: (PokerCards.AVATAR_WIDTH - AVATAR_OVERLAP) * idx, scale: 0, opacity: 0}}
        animate={{x: (PokerCards.AVATAR_WIDTH - AVATAR_OVERLAP) * idx, scale: 1, opacity: 1}}
        transition={{duration: 0.25, ease: 'easeIn'}}
      >
        <DemoAvatar person={person} className='size-11.5 border-2 border-surface-well text-base' />
      </motion.span>
    ))}
  </div>
)

export default DemoPokerAvatarRow
