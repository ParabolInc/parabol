import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TemplateHoverDetails_template$key} from '../../__generated__/TemplateHoverDetails_template.graphql'
import {cn} from '../../ui/cn'
import TemplateHoverDimensions from './TemplateHoverDimensions'
import TemplateHoverTeamHealth from './TemplateHoverTeamHealth'

interface Props {
  templateRef: TemplateHoverDetails_template$key
}

const SHOWN_PROMPT_LIMIT = 8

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
          ...TemplateHoverDimensions_template
        }
        ... on TeamHealthTemplate {
          ...TemplateHoverTeamHealth_template
        }
      }
    `,
    templateRef
  )
  const {type, prompts} = template
  if (type === 'poker') return <TemplateHoverDimensions templateRef={template} />
  if (type === 'teamHealth') return <TemplateHoverTeamHealth templateRef={template} />
  if (!prompts) return null
  const hiddenCount = prompts.length - SHOWN_PROMPT_LIMIT
  return (
    <div className='flex flex-col gap-2'>
      <span className='font-semibold text-fg-secondary text-xs'>
        {type === 'retrospective' ? 'Columns' : 'Questions'}
      </span>
      <ul className='m-0 flex list-none flex-col gap-2 p-0'>
        {prompts.slice(0, SHOWN_PROMPT_LIMIT).map(({id, question, description, groupColor}) => (
          <li key={id} className='flex gap-2'>
            <span
              className='mt-1.5 size-1.5 shrink-0 rounded-full bg-fg-muted'
              style={{backgroundColor: groupColor}}
            />
            <span className='flex min-w-0 flex-col'>
              <span className={cn('text-sm leading-5', description && 'font-semibold')}>
                {question}
              </span>
              {description && (
                <span className='text-fg-secondary text-xs leading-4'>{description}</span>
              )}
            </span>
          </li>
        ))}
      </ul>
      {hiddenCount > 0 && <span className='text-fg-muted text-xs'>and {hiddenCount} more</span>}
    </div>
  )
}

export default TemplateHoverDetails
