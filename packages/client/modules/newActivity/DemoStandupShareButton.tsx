import {motion} from 'motion/react'
import DemoCursor from './DemoCursor'
import StandupShareButton from './StandupShareButton'

interface Props {
  questionCount: number
  isEnabled: boolean
  isPressed: boolean
}

const DemoStandupShareButton = ({questionCount, isEnabled, isPressed}: Props) => (
  <span className='relative flex'>
    <motion.span
      className='flex'
      animate={{scale: isPressed ? [1, 1, 0.94, 1] : 1}}
      transition={{duration: 0.9, times: [0, 0.7, 0.8, 1]}}
    >
      <StandupShareButton questionCount={questionCount} isEnabled={isEnabled} />
    </motion.span>
    {isPressed && (
      <motion.span
        className='absolute top-1/2 left-1/2'
        initial={{x: -150, y: -70, opacity: 0}}
        animate={{x: 0, y: 0, opacity: 1}}
        transition={{duration: 0.6, ease: 'easeInOut'}}
      >
        <DemoCursor />
      </motion.span>
    )}
  </span>
)

export default DemoStandupShareButton
