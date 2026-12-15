import {motion} from 'motion/react'
import {cn} from '../../ui/cn'
import DemoCursor from './DemoCursor'
import DemoReflectionCard from './DemoReflectionCard'

interface Props {
  layoutId: string
  text: string
  color: string
  // where it hovers over the card it's carried to
  position: string
  variant: 'card' | 'dragging'
}

// the card the cursor carries across the board
const DemoCarriedCard = ({layoutId, text, color, position, variant}: Props) => (
  <motion.div
    layoutId={layoutId}
    transition={{layout: {duration: 0.8, ease: 'easeInOut'}}}
    className={cn('absolute z-20', position)}
  >
    <DemoReflectionCard text={text} color={color} variant={variant} />
    <DemoCursor className='top-3 left-28' />
  </motion.div>
)

export default DemoCarriedCard
