import {motion, useReducedMotion} from 'motion/react'
import {useState} from 'react'
import {Tooltip} from '~/ui/Tooltip/Tooltip'
import {TooltipContent} from '~/ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '~/ui/Tooltip/TooltipTrigger'
import {Times} from '../../types/constEnums'

const toWedges = (colors: readonly string[]) => {
  if (colors.length < 2) return colors[0]
  const wedge = 90 / colors.length
  const stops = colors.map((color, idx) => `${color} ${idx * wedge}deg ${(idx + 1) * wedge}deg`)
  return `conic-gradient(from 90deg, ${stops.join(', ')}, ${colors[colors.length - 1]} 90deg)`
}

interface Props {
  colors: readonly string[]
  initialColors?: readonly string[]
  label: string
}

const GroupColorMarker = (props: Props) => {
  const {colors, initialColors = colors, label} = props
  const isReducedMotion = useReducedMotion()
  const fill = toWedges(colors)
  const [layers, setLayers] = useState(() => {
    const initialFill = toWedges(initialColors)
    return {under: initialFill, over: initialFill}
  })
  if (fill !== layers.over) {
    setLayers({under: layers.over, over: fill})
  }
  const isFading = layers.under !== layers.over && !isReducedMotion
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className='absolute top-0 left-0 z-4 h-4 w-4 overflow-hidden rounded-tl'>
          <div
            className='-top-4 -left-4 absolute h-8 w-8 rounded-full'
            style={{background: layers.under}}
          />
          <motion.div
            key={layers.over}
            className='-top-4 -left-4 absolute h-8 w-8 rounded-full'
            style={{background: layers.over}}
            initial={isFading ? {opacity: 0} : false}
            animate={{opacity: 1}}
            transition={{duration: Times.REFLECTION_MARKER_FADE_DURATION / 1000, ease: 'easeOut'}}
            onAnimationComplete={() => setLayers((current) => ({...current, under: current.over}))}
          />
        </div>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

export default GroupColorMarker
