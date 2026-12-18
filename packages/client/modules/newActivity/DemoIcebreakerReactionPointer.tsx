import {motion} from 'motion/react'
import {cn} from '../../ui/cn'
import DemoCursor from './DemoCursor'

export type ReactionInteraction = 'idle' | 'hovered' | 'pressed'

interface Props {
  interaction: ReactionInteraction
}

// your pointer comes down from the stage onto the first reaction and clicks it
const DemoIcebreakerReactionPointer = ({interaction}: Props) => {
  const isOverButton = interaction !== 'idle'
  return (
    <motion.span
      className={cn(
        'pointer-events-none absolute top-1/2 left-1/2 z-30 origin-top-left',
        !isOverButton && 'hidden'
      )}
      initial={false}
      animate={{
        x: isOverButton ? 0 : 150,
        y: isOverButton ? 0 : -130,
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

export default DemoIcebreakerReactionPointer
