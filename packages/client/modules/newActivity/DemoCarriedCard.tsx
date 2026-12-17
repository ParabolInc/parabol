import {motion} from 'motion/react'
import {cn} from '../../ui/cn'
import DemoCursor from './DemoCursor'
import DemoReflectionCard from './DemoReflectionCard'
import type {DemoPerson} from './demoSampleData'

interface Props {
  layoutId: string
  carrier: DemoPerson
  text: string
  color: string
  // where it hovers over the card it's carried to
  position: string
  variant: 'card' | 'dragging'
}

// the card the cursor carries across the board
const DemoCarriedCard = ({layoutId, carrier, text, color, position, variant}: Props) => (
  <motion.div
    layoutId={layoutId}
    transition={{layout: {duration: 0.8, ease: 'easeInOut'}}}
    className={cn('absolute z-20', position)}
  >
    <DemoReflectionCard text={text} color={color} variant={variant} />
    <DemoCursor person={carrier} className='top-3 left-28' />
  </motion.div>
)

export default DemoCarriedCard
