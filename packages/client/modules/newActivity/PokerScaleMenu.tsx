import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PokerScaleMenu_dimension$key} from '../../__generated__/PokerScaleMenu_dimension.graphql'
import {Threshold} from '../../types/constEnums'
import {Check} from '../../ui/icons'
import {MenuContent} from '../../ui/Menu/MenuContent'
import {MenuItem} from '../../ui/Menu/MenuItem'
import {MenuSeparator} from '../../ui/Menu/MenuSeparator'
import scaleValueString from '../meeting/components/scaleValueString'

interface Props {
  dimensionRef: PokerScaleMenu_dimension$key
  onPickScale: (scaleId: string) => void
  onAddScale: (parentScaleId?: string) => void
  onEditScale: () => void
  onDeleteScale: () => void
}

const PokerScaleMenu = (props: Props) => {
  const {dimensionRef, onPickScale, onAddScale, onEditScale, onDeleteScale} = props
  const dimension = useFragment(
    graphql`
      fragment PokerScaleMenu_dimension on TemplateDimension {
        selectedScale {
          id
          name
          isStarter
        }
        team {
          scales {
            id
            name
            isStarter
            values {
              label
              color
            }
          }
        }
      }
    `,
    dimensionRef
  )
  const {selectedScale, team} = dimension
  const scales = team.scales.toSorted((a, b) =>
    a.isStarter !== b.isStarter ? (a.isStarter ? 1 : -1) : a.name.localeCompare(b.name)
  )
  const canAddScale = scales.length < Threshold.MAX_POKER_TEMPLATE_SCALES
  return (
    <MenuContent side='top' align='center' className='flex max-h-80 flex-col overflow-hidden'>
      {selectedScale.isStarter ? (
        canAddScale && (
          <MenuItem onSelect={() => onAddScale(selectedScale.id)}>
            Edit a copy of {selectedScale.name}
          </MenuItem>
        )
      ) : (
        <>
          <MenuItem onSelect={onEditScale}>Edit {selectedScale.name}</MenuItem>
          <MenuItem onSelect={onDeleteScale}>Delete {selectedScale.name}</MenuItem>
        </>
      )}
      {canAddScale ? (
        <MenuItem onSelect={() => onAddScale()}>New scale</MenuItem>
      ) : (
        <MenuItem isDisabled>
          Your team has {Threshold.MAX_POKER_TEMPLATE_SCALES} scales. Delete one to add another
        </MenuItem>
      )}
      <MenuSeparator />
      <div className='min-h-0 overflow-y-auto'>
        {scales.map(({id: scaleId, name, values}) => (
          <MenuItem key={scaleId} onSelect={() => onPickScale(scaleId)} className='gap-3'>
            <span className='flex min-w-0 flex-1 flex-col'>
              <span className='font-semibold text-fg-primary text-sm'>{name}</span>
              <span className='truncate text-fg-secondary text-xs'>{scaleValueString(values)}</span>
            </span>
            {scaleId === selectedScale.id && <Check className='text-accent text-lg' />}
          </MenuItem>
        ))}
      </div>
    </MenuContent>
  )
}

export default PokerScaleMenu
