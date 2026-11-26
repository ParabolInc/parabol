import {motion} from 'motion/react'
import {useState} from 'react'

const OVERSHOOT_EASE = [0.34, 1.56, 0.64, 1] as const

interface Props {
  digit: string
  direction: 1 | -1
  durationMs: number
}

const RollingDigit = (props: Props) => {
  const {digit, direction, durationMs} = props
  const [settledDigit, setSettledDigit] = useState(digit)
  const [rollFrom, setRollFrom] = useState<string | null>(null)
  if (digit !== settledDigit) {
    setRollFrom(settledDigit)
    setSettledDigit(digit)
  }
  if (rollFrom === null) return <span className='inline-block'>{digit}</span>
  const isUp = direction === 1
  return (
    <span className='inline-block h-[1lh] overflow-hidden align-top'>
      <motion.span
        key={`${rollFrom}${digit}`}
        className='flex flex-col'
        initial={{y: isUp ? '0%' : '-50%'}}
        animate={{y: isUp ? '-50%' : '0%'}}
        transition={{duration: durationMs / 1000, ease: OVERSHOOT_EASE}}
        onAnimationComplete={() => setRollFrom(null)}
      >
        <span className='block h-[1lh]'>{isUp ? rollFrom : digit}</span>
        <span className='block h-[1lh]'>{isUp ? digit : rollFrom}</span>
      </motion.span>
    </span>
  )
}

export default RollingDigit
