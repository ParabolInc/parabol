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
import DemoReflectionEditor from './DemoReflectionEditor'
import RetroReflectColumn from './RetroReflectColumn'

interface Props {
  promptRef: RetroBoardColumn_prompt$key
  // every column of the template, so a color or name can't repeat another's
  prompts: RetroBoardEditor_prompts$data
  canRemove: boolean
}

// the meeting's column, with its name, question and colour editable in place
const RetroBoardColumn = (props: Props) => {
  const {promptRef, prompts, canRemove} = props
  const prompt = useFragment(
    graphql`
      fragment RetroBoardColumn_prompt on TemplatePrompt {
        id
        question
        description
        groupColor
        ...EditableTemplatePromptColor_prompt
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
  const removeColumn = () => {
    if (submitting) return
    submitMutation()
    RemoveTemplatePromptMutation(atmosphere, {promptId}, {onError, onCompleted})
  }
  return (
    <div
      className='flex'
      onMouseEnter={() => setIsHover(true)}
      onMouseLeave={() => setIsHover(false)}
    >
      <RetroReflectColumn
        color={groupColor}
        dot={
          <div className='absolute top-3 left-1 z-2'>
            <EditableTemplatePromptColor isOwner prompt={prompt} prompts={prompts} />
          </div>
        }
        title={
          <div className='min-w-0 flex-1 pr-6'>
            <EditableTemplatePrompt
              className='flex text-lg leading-6'
              isOwner
              promptId={promptId}
              question={question}
              isHover={isHover}
              isEditingDescription={false}
              prompts={prompts}
            />
          </div>
        }
        description={
          <EditableTemplateDescription
            className='flex leading-4'
            isOwner
            description={description}
            promptId={promptId}
            onEditingChange={() => {}}
          />
        }
        action={
          canRemove && (
            <button
              type='button'
              aria-label={`Remove the “${question}” column`}
              onClick={removeColumn}
              className='flex size-7 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-fg-secondary hover:bg-surface-hover'
            >
              <Close className='text-base' />
            </button>
          )
        }
      >
        <DemoReflectionEditor typed='' isTyping={false} />
        {error && <StyledError>{error.message}</StyledError>}
      </RetroReflectColumn>
    </div>
  )
}

export default RetroBoardColumn
