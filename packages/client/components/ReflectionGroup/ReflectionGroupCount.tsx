import {motion, useReducedMotion} from 'motion/react'
import RollingCount from './RollingCount'

const FADE_IN_DURATION = 200

interface Props {
  count: number
  isForming?: boolean
  isHeld?: boolean
}

const ReflectionGroupCount = (props: Props) => {
  const {count, isForming, isHeld} = props
  const isReducedMotion = useReducedMotion()
  return (
    <motion.div
      className='-top-[9px] absolute right-2.5 z-5 flex h-4 select-none items-start whitespace-nowrap rounded-full bg-surface-card px-[7px] font-semibold text-[11px] text-fg-secondary leading-4 ring-1 ring-hairline'
      initial={isReducedMotion ? false : {opacity: 0}}
      animate={{opacity: 1}}
      exit={isReducedMotion ? undefined : {opacity: 0}}
      transition={{duration: FADE_IN_DURATION / 1000}}
    >
      <RollingCount
        value={count}
        initialValue={isForming ? count - 1 : count}
        isHeld={isHeld}
        unit='card'
      />
    </motion.div>
  )
}

export default ReflectionGroupCount
