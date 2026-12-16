import {motion, useReducedMotion} from 'motion/react'

const RING_CLASS = 'pointer-events-none absolute inset-0 rounded-full border-2 border-grape-500'
const RING_SECONDS = 2.4

// rings ease out from whoever is answering out loud, the way a video call marks who's talking;
// each ring fades in from nothing and out to nothing, so one starting over never pops into view
const IcebreakerSpeakingRings = () => {
  const isReducedMotion = useReducedMotion()
  if (isReducedMotion) {
    return <span aria-hidden className={`${RING_CLASS} scale-115 opacity-50`} />
  }
  return (
    <>
      {[0, RING_SECONDS / 2].map((delay) => (
        <motion.span
          key={delay}
          aria-hidden
          className={RING_CLASS}
          initial={{scale: 1, opacity: 0}}
          animate={{scale: [1, 1.4], opacity: [0, 0.7, 0]}}
          transition={{
            scale: {duration: RING_SECONDS, delay, repeat: Infinity, ease: 'easeOut'},
            opacity: {
              duration: RING_SECONDS,
              delay,
              repeat: Infinity,
              times: [0, 0.15, 1],
              ease: 'linear'
            }
          }}
        />
      ))}
    </>
  )
}

export default IcebreakerSpeakingRings
