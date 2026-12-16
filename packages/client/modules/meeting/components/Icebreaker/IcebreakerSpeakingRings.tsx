import {motion, useReducedMotion} from 'motion/react'

const RING_CLASS =
  'pointer-events-none absolute inset-0 rounded-full border-2 border-grape-700/40 dark:border-grape-500/60'

// rings ease out from whoever is answering out loud, the way a video call marks who's talking
const IcebreakerSpeakingRings = () => {
  const isReducedMotion = useReducedMotion()
  if (isReducedMotion) {
    return <span aria-hidden className={`${RING_CLASS} scale-115`} />
  }
  return (
    <>
      {[0, 1.2].map((delay) => (
        <motion.span
          key={delay}
          aria-hidden
          className={RING_CLASS}
          initial={{scale: 1, opacity: 0.9}}
          animate={{scale: 1.35, opacity: 0}}
          transition={{duration: 2.4, delay, repeat: Infinity, ease: 'easeOut'}}
        />
      ))}
    </>
  )
}

export default IcebreakerSpeakingRings
