import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TemplateHoverDetails_template$key} from '../../__generated__/TemplateHoverDetails_template.graphql'
import {cn} from '../../ui/cn'

interface Props {
  templateRef: TemplateHoverDetails_template$key
}

const SHOWN_ITEM_LIMIT = 8

const TemplateHoverDetails = (props: Props) => {
  const {templateRef} = props
  const template = useFragment(
    graphql`
      fragment TemplateHoverDetails_template on MeetingTemplate {
        type
        ... on PromptTemplate {
          prompts {
            id
            question
            description
            groupColor
          }
        }
        ... on PokerTemplate {
          dimensions {
            id
            name
            description
            selectedScale {
              id
              name
              values {
                label
              }
            }
          }
        }
        ... on TeamHealthTemplate {
          questions {
            id
            question
          }
        }
      }
    `,
    templateRef
  )
  const {type} = template
  const heading =
    type === 'retrospective' ? 'Columns' : type === 'poker' ? 'Dimensions' : 'Questions'
  const items =
    template.prompts?.map(({id, question, description, groupColor}) => ({
      id,
      title: question,
      detail: description,
      color: groupColor
    })) ??
    template.dimensions?.map(({id, name, description, selectedScale}) => ({
      id,
      title: name,
      detail:
        description ||
        `${selectedScale.name}: ${selectedScale.values.map(({label}) => label).join(', ')}`,
      color: undefined
    })) ??
    template.questions?.map(({id, question}) => ({
      id,
      title: question,
      detail: '',
      color: undefined
    })) ??
    []
  const hiddenCount = items.length - SHOWN_ITEM_LIMIT
  return (
    <div className='flex flex-col gap-2'>
      <span className='font-semibold text-fg-secondary text-xs'>{heading}</span>
      <ul className='m-0 flex list-none flex-col gap-2 p-0'>
        {items.slice(0, SHOWN_ITEM_LIMIT).map(({id, title, detail, color}) => (
          <li key={id} className='flex gap-2'>
            <span
              className='mt-1.5 size-1.5 shrink-0 rounded-full bg-fg-muted'
              style={color ? {backgroundColor: color} : undefined}
            />
            <span className='flex min-w-0 flex-col'>
              <span className={cn('text-sm leading-5', detail && 'font-semibold')}>{title}</span>
              {detail && <span className='text-fg-secondary text-xs leading-4'>{detail}</span>}
            </span>
          </li>
        ))}
      </ul>
      {hiddenCount > 0 && <span className='text-fg-muted text-xs'>and {hiddenCount} more</span>}
    </div>
  )
}

export default TemplateHoverDetails
