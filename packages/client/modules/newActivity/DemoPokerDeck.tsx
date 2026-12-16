import {PokerCards} from '../../types/constEnums'
import DemoPokerCard from './DemoPokerCard'
import {getFanLayout} from './pokerFanLayout'

interface Props {
  scaleValues: readonly {label: string; color: string}[]
  selectedLabel: string | undefined
  isCollapsed: boolean
}

const SELECTED_LIFT = 48
const COLLAPSE_DURATION = 700
const EXPAND_DURATION = 300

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
