import {motion} from 'motion/react'
import {cn} from '../../ui/cn'
import DemoCursor from './DemoCursor'

export type DemoPressInteraction = 'idle' | 'hovered' | 'pressed'

interface Props {
  interaction: DemoPressInteraction
  // where the pointer glides in from, measured from the spot it presses
  from: {x: number; y: number}
  // places the spot it presses
  className: string
}

// your own pointer glides onto a control and clicks it
const DemoPressPointer = ({interaction, from, className}: Props) => {
  const isOverButton = interaction !== 'idle'
  return (
    <motion.span
      className={cn(
        'pointer-events-none absolute z-30 origin-top-left',
        className,
        !isOverButton && 'hidden'
      )}
      initial={false}
      animate={{
        x: isOverButton ? 0 : from.x,
        y: isOverButton ? 0 : from.y,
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

export default DemoPressPointer
