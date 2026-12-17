import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TemplateHoverDimensions_template$key} from '../../__generated__/TemplateHoverDimensions_template.graphql'
import TemplateHoverPokerCard from './TemplateHoverPokerCard'

interface Props {
  templateRef: TemplateHoverDimensions_template$key
}

const SHOWN_DIMENSION_LIMIT = 4

const TemplateHoverDimensions = (props: Props) => {
  const {templateRef} = props
  const template = useFragment(
    graphql`
      fragment TemplateHoverDimensions_template on PokerTemplate {
        dimensions {
          id
          name
          description
          selectedScale {
            id
            name
            values {
              id
              label
              color
            }
          }
        }
      }
    `,
    templateRef
  )
  const {dimensions} = template
  const hiddenCount = dimensions.length - SHOWN_DIMENSION_LIMIT
  return (
    <div className='flex flex-col gap-2'>
      <span className='font-semibold text-fg-secondary text-xs'>Dimensions</span>
      <ul className='m-0 flex list-none flex-col gap-3 p-0'>
        {dimensions
          .slice(0, SHOWN_DIMENSION_LIMIT)
          .map(({id, name, description, selectedScale}) => (
            <li key={id} className='flex flex-col'>
              <span className='flex items-baseline justify-between gap-4'>
                <span className='min-w-0 font-semibold text-sm leading-5'>{name}</span>
                <span className='text-right text-fg-secondary text-xs'>{selectedScale.name}</span>
              </span>
              {description && (
                <span className='text-fg-secondary text-xs leading-4'>{description}</span>
              )}
              <span className='mt-1.5 flex flex-wrap gap-1'>
                {selectedScale.values.map(({id: valueId, label, color}) => (
                  <TemplateHoverPokerCard key={valueId} label={label} color={color} />
                ))}
              </span>
            </li>
          ))}
      </ul>
      {hiddenCount > 0 && <span className='text-fg-muted text-xs'>and {hiddenCount} more</span>}
    </div>
  )
}

export default TemplateHoverDimensions
