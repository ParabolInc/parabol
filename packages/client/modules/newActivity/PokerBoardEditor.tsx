import graphql from 'babel-plugin-relay/macro'
import {useEffect} from 'react'
import {commitLocalUpdate, useFragment} from 'react-relay'
import type {PokerBoardEditor_template$key} from '../../__generated__/PokerBoardEditor_template.graphql'
import StyledError from '../../components/StyledError'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import AddPokerTemplateDimensionMutation from '../../mutations/AddPokerTemplateDimensionMutation'
import {positionAfter} from '../../shared/sortOrder'
import {Threshold} from '../../types/constEnums'
import {Button} from '../../ui/Button/Button'
import {Add} from '../../ui/icons'
import DemoPokerStoryCard from './DemoPokerStoryCard'
import EditorStage from './EditorStage'
import PokerDimensionColumn from './PokerDimensionColumn'

interface Props {
  templateRef: PokerBoardEditor_template$key
}

const PokerBoardEditor = ({templateRef}: Props) => {
  const template = useFragment(
    graphql`
      fragment PokerBoardEditor_template on PokerTemplate {
        id
        team {
          id
        }
        dimensions {
          id
          sortOrder
          ...PokerDimensionColumn_dimension
          ...EditableTemplateDimension_dimensions
        }
      }
    `,
    templateRef
  )
  const {id: templateId, team, dimensions} = template
  const atmosphere = useAtmosphere()
  const {onError, onCompleted, submitMutation, submitting, error} = useMutationProps({
    errorDisplay: 'inline'
  })
  useEffect(
    () => () => {
      commitLocalUpdate(atmosphere, (store) => {
        store.get(team.id)?.setValue(null, 'editingScaleId')
      })
    },
    [atmosphere, team.id]
  )
  const addDimension = () => {
    if (submitting) return
    submitMutation()
    AddPokerTemplateDimensionMutation(
      atmosphere,
      {templateId},
      {
        dimensionCount: dimensions.length,
        sortOrder: positionAfter(dimensions.at(-1)?.sortOrder ?? ''),
        onError,
        onCompleted
      }
    )
  }
  const canAddDimension = dimensions.length < Threshold.MAX_POKER_TEMPLATE_DIMENSIONS
  return (
    <EditorStage
      action={
        <>
          {error && <StyledError>{error.message}</StyledError>}
          {canAddDimension && (
            <Button
              variant='outline'
              size='md'
              onClick={addDimension}
              disabled={submitting}
              className='shrink-0 gap-1.5'
            >
              <Add className='text-lg' />
              Add Dimension
            </Button>
          )}
        </>
      }
    >
      <div className='@container relative flex h-full flex-col'>
        <DemoPokerStoryCard />
        <div className='flex min-h-0 flex-1 gap-3 overflow-x-auto px-3 pt-3'>
          {dimensions.map((dimension) => (
            <PokerDimensionColumn
              key={dimension.id}
              dimensionRef={dimension}
              dimensions={dimensions}
              canRemove={dimensions.length > 1}
            />
          ))}
        </div>
      </div>
    </EditorStage>
  )
}

export default PokerBoardEditor
