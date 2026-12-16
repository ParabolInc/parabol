import graphql from 'babel-plugin-relay/macro'
import {commitLocalUpdate, useFragment} from 'react-relay'
import type {PokerScaleEditingHeader_dimension$key} from '../../__generated__/PokerScaleEditingHeader_dimension.graphql'
import useAtmosphere from '../../hooks/useAtmosphere'
import {Button} from '../../ui/Button/Button'
import EditableTemplateScaleName from '../meeting/components/EditableTemplateScaleName'

interface Props {
  dimensionRef: PokerScaleEditingHeader_dimension$key
}

const PokerScaleEditingHeader = ({dimensionRef}: Props) => {
  const dimension = useFragment(
    graphql`
      fragment PokerScaleEditingHeader_dimension on TemplateDimension {
        team {
          id
          scales {
            ...EditableTemplateScaleName_scales
          }
        }
        selectedScale {
          id
          name
        }
      }
    `,
    dimensionRef
  )
  const {team, selectedScale} = dimension
  const atmosphere = useAtmosphere()
  const finishEditing = () => {
    commitLocalUpdate(atmosphere, (store) => {
      store.get(team.id)?.setValue(null, 'editingScaleId')
    })
  }
  return (
    <div className='-translate-x-1/2 absolute top-0 left-1/2 flex items-center gap-2 whitespace-nowrap'>
      <EditableTemplateScaleName
        className='flex-none pt-0 text-sm leading-6'
        name={selectedScale.name}
        scaleId={selectedScale.id}
        scales={team.scales}
        isOwner
      />
      <Button
        variant='outline'
        size='sm'
        aria-label={`Done editing ${selectedScale.name}`}
        onClick={finishEditing}
      >
        Done
      </Button>
    </div>
  )
}

export default PokerScaleEditingHeader
