import graphql from 'babel-plugin-relay/macro'
import {useRef} from 'react'
import {useFragment} from 'react-relay'
import type {EditableTemplateDimension_dimensions$key} from '../../__generated__/EditableTemplateDimension_dimensions.graphql'
import type {PokerDimensionColumn_dimension$key} from '../../__generated__/PokerDimensionColumn_dimension.graphql'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import RemovePokerTemplateDimensionMutation from '../../mutations/RemovePokerTemplateDimensionMutation'
import {Close} from '../../ui/icons'
import EditableTemplateDimension from '../meeting/components/EditableTemplateDimension'
import DemoPokerVoting from './DemoPokerVoting'
import PokerScaleDeck from './PokerScaleDeck'
import PokerScaleEditingDeck from './PokerScaleEditingDeck'
import {getFanLayout} from './pokerFanLayout'
import useContentWidth from './useContentWidth'

interface Props {
  dimensionRef: PokerDimensionColumn_dimension$key
  dimensions: EditableTemplateDimension_dimensions$key
  canRemove: boolean
}

const MIN_COLUMN_WIDTH = 360

// the hand is sized with room for an Add card, so editing the scale doesn't shrink it again
const PokerDimensionColumn = ({dimensionRef, dimensions, canRemove}: Props) => {
  const dimension = useFragment(
    graphql`
      fragment PokerDimensionColumn_dimension on TemplateDimension {
        id
        name
        team {
          editingScaleId
        }
        selectedScale {
          id
          values {
            label
          }
        }
        ...PokerScaleDeck_dimension
        ...PokerScaleEditingDeck_dimension
      }
    `,
    dimensionRef
  )
  const {id: dimensionId, name, team, selectedScale} = dimension
  const atmosphere = useAtmosphere()
  const {onError, onCompleted, submitting, submitMutation} = useMutationProps()
  const removeDimension = () => {
    if (submitting) return
    submitMutation()
    RemovePokerTemplateDimensionMutation(atmosphere, {dimensionId}, {onError, onCompleted})
  }
  const columnRef = useRef<HTMLDivElement>(null)
  const contentWidth = useContentWidth(columnRef)
  const isEditingScale = team.editingScaleId === selectedScale.id
  const {width: fanWidth} = getFanLayout(selectedScale.values.length + 1)
  const fittedScale = contentWidth ? Math.min(1, (contentWidth - 16) / fanWidth) : 1
  // the scale being edited stays full size, so its cards' controls do too; the row scrolls instead
  const fanScale = isEditingScale ? 1 : fittedScale
  return (
    <div
      ref={columnRef}
      className='relative flex h-full flex-1 flex-col overflow-clip rounded-t-lg bg-surface-well px-2'
      style={{minWidth: isEditingScale ? fanWidth + 32 : MIN_COLUMN_WIDTH}}
    >
      <div className='flex items-center px-4 py-2'>
        <div className='mr-auto min-w-0'>
          <EditableTemplateDimension
            className='font-semibold text-base leading-6'
            isOwner
            isHover
            isEditingDescription={false}
            dimensionId={dimensionId}
            dimensionName={name}
            dimensions={dimensions}
          />
        </div>
        {canRemove && (
          <button
            type='button'
            aria-label={`Remove the “${name}” dimension`}
            onClick={removeDimension}
            className='flex size-6 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-fg-secondary hover:bg-surface-hover'
          >
            <Close className='text-base' />
          </button>
        )}
      </div>
      <DemoPokerVoting voters={[]} memberCount={0} revealInteraction='idle' />
      {isEditingScale ? (
        <PokerScaleEditingDeck dimensionRef={dimension} fanScale={fanScale} />
      ) : (
        <PokerScaleDeck dimensionRef={dimension} fanScale={fanScale} />
      )}
    </div>
  )
}

export default PokerDimensionColumn
