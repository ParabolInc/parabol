import {useReducedMotion} from 'motion/react'
import {useEffect, useState} from 'react'
import plural from '../../utils/plural'
import RollingDigit from './RollingDigit'

export const ROLL_DURATION = 350
const STEP_DURATION = 90

interface Props {
  value: number
  initialValue?: number
  isHeld?: boolean
  unit?: string
}

const RollingCount = (props: Props) => {
  const {value, initialValue = value, isHeld = false, unit} = props
  const isReducedMotion = useReducedMotion()
  const [shownValue, setShownValue] = useState(initialValue)
  const [direction, setDirection] = useState<1 | -1>(1)
  const [rollDuration, setRollDuration] = useState(ROLL_DURATION)
  const [isStepping, setIsStepping] = useState(false)
  if (isStepping && shownValue === value) {
    setIsStepping(false)
  }

  useEffect(() => {
    if (isHeld || shownValue === value) return
    if (isReducedMotion) {
      setShownValue(value)
      return
    }
    const step = value > shownValue ? 1 : -1
    const timer = window.setTimeout(
      () => {
        if (!isStepping) {
          setRollDuration(Math.abs(value - shownValue) > 1 ? STEP_DURATION : ROLL_DURATION)
        }
        setIsStepping(true)
        setDirection(step)
        setShownValue(shownValue + step)
      },
      isStepping ? STEP_DURATION : 0
    )
    return () => window.clearTimeout(timer)
  }, [value, shownValue, isHeld, isStepping, isReducedMotion])

  const digits = String(shownValue).split('')
  return (
    <span className='inline-flex whitespace-pre'>
      <span className='inline-flex tabular-nums'>
        {digits.map((digit, idx) => (
          <RollingDigit
            key={digits.length - idx}
            digit={digit}
            direction={direction}
            durationMs={rollDuration}
          />
        ))}
      </span>
      {unit && ` ${plural(shownValue, unit)}`}
    </span>
  )
}

export default RollingCount
