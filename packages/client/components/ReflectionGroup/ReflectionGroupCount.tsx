import {motion, useReducedMotion} from 'motion/react'
import {useEffect, useRef, useState} from 'react'
import useFloatAboveClone from '../../hooks/useFloatAboveClone'
import RollingCount, {ROLL_DURATION} from './RollingCount'

const FADE_IN_DURATION = 200

interface Props {
  count: number
  isForming?: boolean
  /** A card landing in the group. The count rolls to its new number as the card lands */
  landingReflectionId?: string
  landingMs?: number
  /** The group is hidden, so the count mustn't float over what covers it */
  isHidden?: boolean
}

const ReflectionGroupCount = (props: Props) => {
  const {count, isForming, landingReflectionId, landingMs = 0, isHidden} = props
  const isReducedMotion = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const [rolledLandingId, setRolledLandingId] = useState<string | null>(null)
  if (!landingReflectionId && rolledLandingId) {
    setRolledLandingId(null)
  }
  const isHeld = !!landingReflectionId && rolledLandingId !== landingReflectionId
  useEffect(() => {
    if (!landingReflectionId) return
    const timer = window.setTimeout(
      () => setRolledLandingId(landingReflectionId),
      Math.max(0, landingMs - ROLL_DURATION)
    )
    return () => window.clearTimeout(timer)
  }, [landingReflectionId, landingMs])
  useFloatAboveClone(ref, isHidden ? undefined : landingReflectionId)
  return (
    <motion.div
      ref={ref}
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
