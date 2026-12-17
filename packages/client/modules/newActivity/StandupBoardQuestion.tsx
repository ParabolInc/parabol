import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {EditableTemplatePrompt_prompts$key} from '../../__generated__/EditableTemplatePrompt_prompts.graphql'
import type {StandupBoardQuestion_prompt$key} from '../../__generated__/StandupBoardQuestion_prompt.graphql'
import StyledError from '../../components/StyledError'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import RemoveTemplatePromptMutation from '../../mutations/RemoveTemplatePromptMutation'
import {Close} from '../../ui/icons'
import EditableTemplatePrompt from '../meeting/components/EditableTemplatePrompt'
import StandupComposerQuestion from './StandupComposerQuestion'
import StandupDescriptionInput from './StandupDescriptionInput'

interface Props {
  promptRef: StandupBoardQuestion_prompt$key
  // every question of the template, so a rename can't repeat another
  prompts: EditableTemplatePrompt_prompts$key
  // a template keeps at least one question
  isOnlyQuestion: boolean
}

const StandupBoardQuestion = (props: Props) => {
  const {promptRef, prompts, isOnlyQuestion} = props
  const prompt = useFragment(
    graphql`
      fragment StandupBoardQuestion_prompt on TemplatePrompt {
        id
        question
        description
        groupColor
      }
    `,
    promptRef
  )
  const {id: promptId, question, description, groupColor} = prompt
  const [isHover, setIsHover] = useState(false)
  const atmosphere = useAtmosphere()
  const {onError, onCompleted, submitMutation, submitting, error} = useMutationProps({
    errorDisplay: 'inline'
  })
  const removeQuestion = () => {
    if (submitting) return
    submitMutation()
    RemoveTemplatePromptMutation(atmosphere, {promptId}, {onError, onCompleted})
  }
  return (
    <div onMouseEnter={() => setIsHover(true)} onMouseLeave={() => setIsHover(false)}>
      <StandupComposerQuestion
        color={groupColor}
        question={
          <EditableTemplatePrompt
            className='[&_svg]:-my-px text-[13px] leading-[normal] [&_.text-fg-primary]:text-fg-secondary'
            isOwner
            promptId={promptId}
            question={question}
            isHover={isHover}
            isEditingDescription={false}
            prompts={prompts}
          />
        }
        isOnlyQuestion={isOnlyQuestion}
        questionEnd={
          !isOnlyQuestion && (
            <button
              type='button'
              aria-label={`Remove “${question}”`}
              onClick={removeQuestion}
              className='-my-1 flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-fg-muted hover:bg-surface-hover hover:text-fg-secondary'
            >
              <Close className='text-base' />
            </button>
          )
        }
      >
        <StandupDescriptionInput
          promptId={promptId}
          question={question}
          description={description}
        />
      </StandupComposerQuestion>
      {error && <StyledError className='pt-1 text-left'>{error.message}</StyledError>}
    </div>
  )
}

export default StandupBoardQuestion
