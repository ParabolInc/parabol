import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TemplateContentLine_template$key} from '../../__generated__/TemplateContentLine_template.graphql'
import {cn} from '../../ui/cn'

interface Props {
  templateRef: TemplateContentLine_template$key
}

// a retro's columns, a standup's questions, a poker template's dimensions or a Team Health
// template's categories. One line that fades out where it overflows from md up, in full on a phone
const TemplateContentLine = (props: Props) => {
  const {templateRef} = props
  const template = useFragment(
    graphql`
      fragment TemplateContentLine_template on MeetingTemplate {
        ... on PromptTemplate {
          prompts {
            id
            question
            groupColor
          }
        }
        ... on PokerTemplate {
          dimensions {
            id
            name
            selectedScale {
              id
              values {
                color
              }
            }
          }
        }
        ... on TeamHealthTemplate {
          questions {
            id
            category {
              id
              name
            }
          }
        }
      }
    `,
    templateRef
  )
  const healthCategories = [
    ...new Map(template.questions?.map(({category}) => [category.id, category])).values()
  ]
  const items =
    template.prompts?.map(({id, question, groupColor}) => ({
      id,
      label: question,
      color: groupColor
    })) ??
    template.dimensions?.map(({id, name, selectedScale}) => ({
      id,
      label: name,
      color: selectedScale.values[0]?.color
    })) ??
    healthCategories.map(({id, name}) => ({id, label: name, color: undefined}))
  return (
    <span className='md:mask-r-from-85% flex flex-wrap gap-x-3 gap-y-0.5 text-fg-secondary text-xs leading-5 md:flex-nowrap md:overflow-hidden'>
      {items.map(({id, label, color}) => (
        <span key={id} className='flex min-w-0 shrink-0 items-center gap-1.5 md:max-w-48'>
          <span
            className={cn('size-1.5 shrink-0 rounded-full', !color && 'bg-fg-muted')}
            style={color ? {backgroundColor: color} : undefined}
          />
          <span className='md:truncate'>{label}</span>
        </span>
      ))}
    </span>
  )
}

export default TemplateContentLine
