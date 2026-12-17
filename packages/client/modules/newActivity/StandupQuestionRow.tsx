import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {EditableTemplatePrompt_prompts$key} from '../../__generated__/EditableTemplatePrompt_prompts.graphql'
import type {StandupQuestionRow_prompt$key} from '../../__generated__/StandupQuestionRow_prompt.graphql'
import StyledError from '../../components/StyledError'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import RemoveTemplatePromptMutation from '../../mutations/RemoveTemplatePromptMutation'
import UpdateTemplatePromptDescriptionMutation from '../../mutations/UpdateTemplatePromptDescriptionMutation'
import {Close} from '../../ui/icons'
import EditableTemplatePrompt from '../meeting/components/EditableTemplatePrompt'

interface Props {
  promptRef: StandupQuestionRow_prompt$key
  // every question of the template, so a rename can't repeat another
  promptsRef: EditableTemplatePrompt_prompts$key
  canRemove: boolean
}

const MAX_DESCRIPTION_LENGTH = 256

const StandupQuestionRow = (props: Props) => {
  const {promptRef, promptsRef, canRemove} = props
  const prompt = useFragment(
    graphql`
      fragment StandupQuestionRow_prompt on TemplatePrompt {
        id
        question
        description
        groupColor
      }
    `,
    promptRef
  )
  const {id: promptId, question, description, groupColor} = prompt
  const [descriptionDraft, setDescriptionDraft] = useState(description)
  const [isHover, setIsHover] = useState(false)
  const atmosphere = useAtmosphere()
  const {onError, onCompleted, submitMutation, submitting, error} = useMutationProps({
    errorDisplay: 'inline'
  })
  const saveDescription = () => {
    const nextDescription = descriptionDraft.trim()
    if (submitting || nextDescription === description) return
    submitMutation()
    UpdateTemplatePromptDescriptionMutation(
      atmosphere,
      {promptId, description: nextDescription},
      {onError, onCompleted}
    )
  }
  const removeQuestion = () => {
    if (submitting) return
    submitMutation()
    RemoveTemplatePromptMutation(atmosphere, {promptId}, {onError, onCompleted})
  }
  return (
    <div
      className='flex flex-col gap-1.5'
      onMouseEnter={() => setIsHover(true)}
      onMouseLeave={() => setIsHover(false)}
    >
      <div className='flex items-center gap-2.5'>
        <span className='size-2 shrink-0 rounded-full' style={{backgroundColor: groupColor}} />
        <div className='min-w-0 flex-1 font-semibold'>
          <EditableTemplatePrompt
            isOwner
            promptId={promptId}
            question={question}
            isHover={isHover}
            isEditingDescription={false}
            prompts={promptsRef}
          />
        </div>
        {canRemove && (
          <button
            type='button'
            aria-label={`Remove “${question}”`}
            onClick={removeQuestion}
            className='flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-fg-muted hover:bg-surface-hover hover:text-fg-secondary'
          >
            <Close className='text-lg' />
          </button>
        )}
      </div>
      <textarea
        value={descriptionDraft}
        onChange={(e) => setDescriptionDraft(e.target.value)}
        onBlur={saveDescription}
        maxLength={MAX_DESCRIPTION_LENGTH}
        rows={3}
        aria-label={`Description in the answer box for “${question}”`}
        placeholder='Add a description people see here'
        className='field-sizing-content block min-h-22 w-full resize-y rounded-md border border-hairline-field bg-surface-card px-3 py-2.5 text-base text-fg-muted leading-normal outline-none placeholder:text-fg-muted placeholder:italic focus:border-fg-secondary md:text-sm'
      />
      {error && <StyledError>{error.message}</StyledError>}
    </div>
  )
}

export default StandupQuestionRow
