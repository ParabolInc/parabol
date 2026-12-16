import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PokerScaleEditingDeck_dimension$key} from '../../__generated__/PokerScaleEditingDeck_dimension.graphql'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import MovePokerTemplateScaleValueMutation from '../../mutations/MovePokerTemplateScaleValueMutation'
import RemovePokerTemplateScaleValueMutation from '../../mutations/RemovePokerTemplateScaleValueMutation'
import {Threshold} from '../../types/constEnums'
import isSpecialPokerLabel from '../../utils/isSpecialPokerLabel'
import PokerAddCard from './PokerAddCard'
import PokerEditableCard from './PokerEditableCard'
import PokerScaleEditingHeader from './PokerScaleEditingHeader'
import {getFanCardTransform, getFanLayout} from './pokerFanLayout'
import useFanCardDrag from './useFanCardDrag'

interface Props {
  dimensionRef: PokerScaleEditingDeck_dimension$key
  fanScale: number
}

const DRAG_LIFT = 24

// While a card is dragged the others make room at the slot it would drop into
const PokerScaleEditingDeck = ({dimensionRef, fanScale}: Props) => {
  const dimension = useFragment(
    graphql`
      fragment PokerScaleEditingDeck_dimension on TemplateDimension {
        ...PokerScaleEditingHeader_dimension
        selectedScale {
          id
          values {
            label
            color
          }
          ...PokerAddCard_scale
          ...ScaleValuePalettePicker_scale
        }
      }
    `,
    dimensionRef
  )
  const {selectedScale} = dimension
  const {id: scaleId, values} = selectedScale
  const atmosphere = useAtmosphere()
  const {onError, onCompleted, submitMutation} = useMutationProps()
  const labels = values.map(({label}) => label)
  const lastMovableIdx = labels.filter((label) => !isSpecialPokerLabel(label)).length - 1
  const canAddCard = values.length < Threshold.MAX_POKER_SCALE_VALUES
  const layout = getFanLayout(values.length + (canAddCard ? 1 : 0))
  const removeCard = (label: string) => {
    submitMutation()
    RemovePokerTemplateScaleValueMutation(atmosphere, {scaleId, label}, {onError, onCompleted})
  }
  const moveCard = (label: string, index: number) => {
    submitMutation()
    MovePokerTemplateScaleValueMutation(atmosphere, {scaleId, label, index}, {onError, onCompleted})
  }
  const {draggedLabel, draggedSlot, dropIdx, getHandleProps} = useFanCardDrag(
    layout.slotWidth * fanScale,
    lastMovableIdx,
    moveCard
  )
  const laidOutLabels =
    draggedLabel !== null && dropIdx !== null
      ? labels.filter((label) => label !== draggedLabel).toSpliced(dropIdx, 0, draggedLabel)
      : labels
  return (
    <div
      className='-translate-x-1/2 absolute bottom-0 left-1/2'
      style={{width: layout.width * fanScale, height: layout.height * fanScale + 48}}
    >
      <PokerScaleEditingHeader dimensionRef={dimension} />
      <div
        className='absolute bottom-0 left-[calc(50%-62.5px)] origin-[62.5px_0px]'
        style={{transform: `scale(${fanScale})`}}
      >
        {values.map(({label, color}, idx) => {
          const isDragged = label === draggedLabel && draggedSlot !== null
          const slotTransform = getFanCardTransform(
            layout,
            isDragged ? draggedSlot : laidOutLabels.indexOf(label)
          )
          return (
            <PokerEditableCard
              key={label}
              scaleRef={selectedScale}
              scaleId={scaleId}
              label={label}
              color={color}
              takenLabels={labels.filter((takenLabel) => takenLabel !== label)}
              transform={isDragged ? `${slotTransform} translateY(-${DRAG_LIFT}px)` : slotTransform}
              isDragged={isDragged}
              isSpecial={isSpecialPokerLabel(label)}
              dragHandleProps={getHandleProps(label, idx)}
              onRemove={() => removeCard(label)}
            />
          )
        })}
        {canAddCard && (
          <PokerAddCard
            scaleRef={selectedScale}
            transform={getFanCardTransform(layout, values.length)}
          />
        )}
      </div>
    </div>
  )
}

export default PokerScaleEditingDeck
