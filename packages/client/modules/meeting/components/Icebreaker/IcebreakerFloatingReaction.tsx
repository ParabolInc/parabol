import {motion, useReducedMotion} from 'motion/react'

export interface FloatingIcebreakerReaction {
  id: number
  emoji: string
  senderName: string
  /** px from the layer's left edge */
  left: number
  rise: number
  sway: number
  duration: number
}

interface Props {
  reaction: FloatingIcebreakerReaction
  onDone: (id: number) => void
}

// a balloon's flight: a steady climb with a slow side-to-side drift, fading in at the start and out near the top
const IcebreakerFloatingReaction = ({reaction, onDone}: Props) => {
  const {id, emoji, senderName, left, rise, sway, duration} = reaction
  const isReducedMotion = useReducedMotion()
  return (
    <motion.div
      className='-ml-10 absolute bottom-9 single-reflection-column:bottom-[104px] flex w-20 flex-col items-center gap-0.5'
      style={{left}}
      initial={{opacity: 0, y: 0, x: 0, scale: 0.85}}
      animate={
        isReducedMotion
          ? {opacity: [0, 1, 1, 0]}
          : {opacity: [0, 1, 1, 0], y: -rise, x: [0, sway, -sway * 0.7, sway * 0.5, 0], scale: 1}
      }
      transition={{
        opacity: {duration, times: [0, 0.1, 0.72, 1], ease: 'linear'},
        y: {duration, ease: 'linear'},
        x: {duration, ease: 'easeInOut'},
        scale: {duration: 0.6, ease: 'easeOut'}
      }}
      onAnimationComplete={() => onDone(id)}
    >
      <span className='font-sans text-4xl leading-none'>{emoji}</span>
      <span className='whitespace-nowrap rounded-full bg-surface-card/90 px-2 font-semibold text-fg-primary text-xs leading-[18px] shadow-sm'>
        {senderName}
      </span>
    </motion.div>
  )
}

export default IcebreakerFloatingReaction
