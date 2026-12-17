import {motion} from 'motion/react'
import {cn} from '../../ui/cn'
import DemoCursor from './DemoCursor'
import type {RevealButtonInteraction} from './DemoPokerRevealButton'

interface Props {
  interaction: RevealButtonInteraction
}

// the facilitator's own pointer comes up from their card in the deck onto Reveal Votes and clicks it
const DemoPokerRevealPointer = ({interaction}: Props) => {
  const isOverButton = interaction !== 'idle'
  return (
    <motion.span
      className={cn(
        'pointer-events-none absolute top-[34px] left-[118px] z-30 origin-top-left',
        !isOverButton && 'hidden'
      )}
      initial={false}
      animate={{
        x: isOverButton ? 0 : 290,
        y: isOverButton ? 0 : 170,
        opacity: isOverButton ? 1 : 0,
        scale: interaction === 'pressed' ? [1, 0.8, 1] : 1
      }}
      transition={
        isOverButton
          ? {
              default: {duration: 0.55, ease: [0.4, 0, 0.2, 1]},
              opacity: {duration: 0.15},
              scale: {duration: 0.25}
            }
          : {duration: 0}
      }
    >
      <DemoCursor className='top-0 left-0' />
    </motion.span>
  )
}

export default DemoPokerRevealPointer
