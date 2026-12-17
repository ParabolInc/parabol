import graphql from 'babel-plugin-relay/macro'
import {commitLocalUpdate, useFragment} from 'react-relay'
import type {PokerScaleDeck_dimension$key} from '../../__generated__/PokerScaleDeck_dimension.graphql'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import AddPokerTemplateScaleMutation from '../../mutations/AddPokerTemplateScaleMutation'
import RemovePokerTemplateScaleMutation from '../../mutations/RemovePokerTemplateScaleMutation'
import UpdatePokerTemplateDimensionScaleMutation from '../../mutations/UpdatePokerTemplateDimensionScaleMutation'
import {KeyboardArrowDown} from '../../ui/icons'
import {Menu} from '../../ui/Menu/Menu'
import DemoPokerCard from './DemoPokerCard'
import PokerScaleMenu from './PokerScaleMenu'
import {getFanCardTransform, getFanLayout} from './pokerFanLayout'

interface Props {
  dimensionRef: PokerScaleDeck_dimension$key
  fanScale: number
}

// adding a scale marks it as the team's editingScaleId, so giving it to this dimension opens its editing deck
const PokerScaleDeck = ({dimensionRef, fanScale}: Props) => {
  const dimension = useFragment(
    graphql`
      fragment PokerScaleDeck_dimension on TemplateDimension {
        id
        selectedScale {
          id
          name
          values {
            label
            color
          }
        }
        team {
          id
        }
        ...PokerScaleMenu_dimension
      }
    `,
    dimensionRef
  )
  const {id: dimensionId, selectedScale, team} = dimension
  const {id: selectedScaleId, name, values} = selectedScale
  const atmosphere = useAtmosphere()
  const {onError, onCompleted, submitting, submitMutation} = useMutationProps()
  const pickScale = (scaleId: string) => {
    if (scaleId === selectedScaleId) return
    submitMutation()
    UpdatePokerTemplateDimensionScaleMutation(
      atmosphere,
      {dimensionId, scaleId},
      {onError, onCompleted}
    )
  }
  const addScale = (parentScaleId?: string) => {
    if (submitting) return
    submitMutation()
    AddPokerTemplateScaleMutation(
      atmosphere,
      {teamId: team.id, parentScaleId},
      {
        onError,
        onCompleted: (res, errors) => {
          onCompleted(res, errors)
          const newScaleId = res?.addPokerTemplateScale?.scale?.id
          if (newScaleId) pickScale(newScaleId)
        }
      }
    )
  }
  const editScale = () => {
    commitLocalUpdate(atmosphere, (store) => {
      store.get(team.id)?.setValue(selectedScaleId, 'editingScaleId')
    })
  }
  const deleteScale = () => {
    if (submitting) return
    submitMutation()
    RemovePokerTemplateScaleMutation(atmosphere, {scaleId: selectedScaleId}, {onError, onCompleted})
  }
  const layout = getFanLayout(values.length)
  return (
    <Menu
      trigger={
        <button
          type='button'
          aria-label={`Change the scale, now ${name}`}
          className='group -translate-x-1/2 absolute bottom-0 left-1/2 cursor-pointer border-0 bg-transparent p-0'
          style={{width: layout.width * fanScale, height: layout.height * fanScale + 48}}
        >
          <span className='-translate-x-1/2 absolute top-0 left-1/2 flex items-center gap-1 whitespace-nowrap rounded-md bg-surface-card py-0.5 pr-1 pl-2 font-semibold text-fg-primary text-sm leading-6 shadow-[var(--shadow-card)] group-hover:text-accent group-data-[state=open]:text-accent'>
            {name}
            <KeyboardArrowDown className='text-lg' />
          </span>
          <span className='group-hover:-translate-y-2 group-data-[state=open]:-translate-y-2 absolute inset-x-0 bottom-0 transition-transform duration-200'>
            <span
              className='absolute bottom-0 left-[calc(50%-62.5px)] origin-[62.5px_0px]'
              style={{transform: `scale(${fanScale})`}}
            >
              {values.map(({label, color}, idx) => (
                <DemoPokerCard
                  key={label}
                  label={label}
                  color={color}
                  style={{transform: getFanCardTransform(layout, idx)}}
                />
              ))}
            </span>
          </span>
        </button>
      }
    >
      <PokerScaleMenu
        dimensionRef={dimension}
        onPickScale={pickScale}
        onAddScale={addScale}
        onEditScale={editScale}
        onDeleteScale={deleteScale}
      />
    </Menu>
  )
}

export default PokerScaleDeck
