import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {RetroBoardColumn_prompt$key} from '../../__generated__/RetroBoardColumn_prompt.graphql'
import type {RetroBoardEditor_prompts$data} from '../../__generated__/RetroBoardEditor_prompts.graphql'
import StyledError from '../../components/StyledError'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import RemoveTemplatePromptMutation from '../../mutations/RemoveTemplatePromptMutation'
import {Close} from '../../ui/icons'
import EditableTemplateDescription from '../meeting/components/EditableTemplateDescription'
import EditableTemplatePrompt from '../meeting/components/EditableTemplatePrompt'
import EditableTemplatePromptColor from '../meeting/components/EditableTemplatePromptColor'

interface Props {
  promptRef: RetroBoardColumn_prompt$key
  // every column of the template, so a color or name can't repeat another's
  prompts: RetroBoardEditor_prompts$data
  canRemove: boolean
}

const RetroBoardColumn = (props: Props) => {
  const {promptRef, prompts, canRemove} = props
  const prompt = useFragment(
    graphql`
      fragment RetroBoardColumn_prompt on TemplatePrompt {
        id
        question
        description
        ...EditableTemplatePromptColor_prompt
      }
    `,
    promptRef
  )
  const {id: promptId, question, description} = prompt
  const [isHover, setIsHover] = useState(false)
  const atmosphere = useAtmosphere()
  const {onError, onCompleted, submitMutation, submitting, error} = useMutationProps({
    errorDisplay: 'inline'
  })
  const removeColumn = () => {
    if (submitting) return
    submitMutation()
    RemoveTemplatePromptMutation(atmosphere, {promptId}, {onError, onCompleted})
  }
  return (
    <div
      className='flex min-w-0 flex-1 flex-col gap-1.5 rounded-xl bg-grape-500/10 p-3'
      onMouseEnter={() => setIsHover(true)}
      onMouseLeave={() => setIsHover(false)}
    >
      <div className='flex items-center gap-2'>
        <EditableTemplatePromptColor isOwner prompt={prompt} prompts={prompts} />
        <div className='min-w-0 flex-1 font-semibold'>
          <EditableTemplatePrompt
            isOwner
            promptId={promptId}
            question={question}
            isHover={isHover}
            isEditingDescription={false}
            prompts={prompts}
          />
        </div>
        {canRemove && (
          <button
            type='button'
            aria-label={`Remove the “${question}” column`}
            onClick={removeColumn}
            className='flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-fg-muted hover:bg-surface-hover hover:text-fg-secondary'
          >
            <Close className='text-base' />
          </button>
        )}
      </div>
      <EditableTemplateDescription
        isOwner
        description={description}
        promptId={promptId}
        onEditingChange={() => {}}
      />
      <div className='mt-1 flex-1 rounded-md border border-hairline-strong border-dashed p-3 text-fg-muted text-xs'>
        Reflections go here
      </div>
      {error && <StyledError>{error.message}</StyledError>}
    </div>
  )
}

export default RetroBoardColumn
