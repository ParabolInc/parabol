import graphql from 'babel-plugin-relay/macro'
import {commitLocalUpdate, useFragment} from 'react-relay'
import type {PokerScaleEditingDeck_dimension$key} from '../../__generated__/PokerScaleEditingDeck_dimension.graphql'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import RemovePokerTemplateScaleValueMutation from '../../mutations/RemovePokerTemplateScaleValueMutation'
import {Threshold} from '../../types/constEnums'
import {Button} from '../../ui/Button/Button'
import isSpecialPokerLabel from '../../utils/isSpecialPokerLabel'
import EditableTemplateScaleName from '../meeting/components/EditableTemplateScaleName'
import PokerAddCard from './PokerAddCard'
import PokerEditableCard from './PokerEditableCard'
import {getFanCardTransform, getFanLayout} from './pokerFanLayout'

interface Props {
  dimensionRef: PokerScaleEditingDeck_dimension$key
  fanScale: number
}

// every scale keeps its ? and Pass cards, so they get no X
const PokerScaleEditingDeck = ({dimensionRef, fanScale}: Props) => {
  const dimension = useFragment(
    graphql`
      fragment PokerScaleEditingDeck_dimension on TemplateDimension {
        team {
          id
          scales {
            ...EditableTemplateScaleName_scales
          }
        }
        selectedScale {
          id
          name
          values {
            label
            color
          }
          ...PokerAddCard_scale
        }
      }
    `,
    dimensionRef
  )
  const {team, selectedScale} = dimension
  const {id: scaleId, name, values} = selectedScale
  const atmosphere = useAtmosphere()
  const {onError, onCompleted, submitMutation} = useMutationProps()
  const canAddCard = values.length < Threshold.MAX_POKER_SCALE_VALUES
  const layout = getFanLayout(values.length + (canAddCard ? 1 : 0))
  const removeCard = (label: string) => {
    submitMutation()
    RemovePokerTemplateScaleValueMutation(atmosphere, {scaleId, label}, {onError, onCompleted})
  }
  const finishEditing = () => {
    commitLocalUpdate(atmosphere, (store) => {
      store.get(team.id)?.setValue(null, 'editingScaleId')
    })
  }
  return (
    <div
      className='-translate-x-1/2 absolute bottom-0 left-1/2'
      style={{width: layout.width * fanScale, height: layout.height * fanScale + 48}}
    >
      <div className='-translate-x-1/2 absolute top-0 left-1/2 flex items-center gap-2 whitespace-nowrap'>
        <EditableTemplateScaleName
          className='flex-none pt-0 text-sm leading-6'
          name={name}
          scaleId={scaleId}
          scales={team.scales}
          isOwner
        />
        <Button
          variant='outline'
          size='sm'
          aria-label={`Done editing ${name}`}
          onClick={finishEditing}
        >
          Done
        </Button>
      </div>
      <div
        className='absolute bottom-0 left-[calc(50%-62.5px)] origin-[62.5px_0px]'
        style={{transform: `scale(${fanScale})`}}
      >
        {values.map(({label, color}, idx) => (
          <PokerEditableCard
            key={label}
            label={label}
            color={color}
            transform={getFanCardTransform(layout, idx)}
            onRemove={isSpecialPokerLabel(label) ? undefined : () => removeCard(label)}
          />
        ))}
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
