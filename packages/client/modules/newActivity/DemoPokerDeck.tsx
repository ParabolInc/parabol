import {PokerCards} from '../../types/constEnums'
import getRotatedBBox from '../../utils/getRotatedBBox'
import DemoPokerCard from './DemoPokerCard'

interface Props {
  scaleValues: readonly {label: string; color: string}[]
  selectedLabel: string | undefined
  isCollapsed: boolean
}

const SELECTED_LIFT = 48
const COLLAPSE_DURATION = 700
const EXPAND_DURATION = 300

// production's PokerCardDeck fan: a tilt and a radius that grow with the number of cards
const getFanLayout = (cardCount: number) => {
  const tilt = 0.256 * cardCount + 5.94
  const radius = 105 * cardCount + 435
  const rotationPerCard = (tilt * 2) / cardCount
  const initialRotation = ((cardCount - 1) / 2) * -rotationPerCard
  const {height} = getRotatedBBox(tilt, PokerCards.WIDTH, PokerCards.HEIGHT)
  const pxBelowFold = height * (1 - PokerCards.MAX_HIDDEN)
  const yOffset = radius * Math.cos((initialRotation * Math.PI) / 180) - pxBelowFold
  return {radius, rotationPerCard, initialRotation, yOffset}
}

const DemoPokerDeck = ({scaleValues, selectedLabel, isCollapsed}: Props) => {
  const {radius, rotationPerCard, initialRotation, yOffset} = getFanLayout(scaleValues.length)
  return (
    <div className='absolute bottom-0 left-[calc(50%-62.5px)]'>
      {scaleValues.map(({label, color}, idx) => {
        const isSelected = label === selectedLabel
        const rotation = initialRotation + rotationPerCard * idx
        const radians = (rotation * Math.PI) / 180
        const fannedX = radius * Math.sin(radians)
        const fannedY = -radius * Math.cos(radians) + yOffset - (isSelected ? SELECTED_LIFT : 0)
        return (
          <DemoPokerCard
            key={label}
            label={label}
            color={color}
            style={{
              transform: isCollapsed
                ? `translate(calc(50cqw - ${PokerCards.WIDTH / 4}px), -${PokerCards.HEIGHT}px)`
                : `translate(${fannedX}px, ${fannedY}px) rotate(${rotation}deg)`,
              transitionDuration: `${isCollapsed ? COLLAPSE_DURATION : EXPAND_DURATION}ms`,
              zIndex: isSelected && isCollapsed ? 1 : undefined
            }}
          />
        )
      })}
    </div>
  )
}

export default DemoPokerDeck
