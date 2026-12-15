import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {RetroBoardEditor_prompts$key} from '../../__generated__/RetroBoardEditor_prompts.graphql'
import StyledError from '../../components/StyledError'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import AddTemplatePromptMutation from '../../mutations/AddTemplatePromptMutation'
import {positionAfter} from '../../shared/sortOrder'
import {Threshold} from '../../types/constEnums'
import {Add} from '../../ui/icons'
import RetroBoardColumn from './RetroBoardColumn'
import RetroColumnRow from './RetroColumnRow'

interface Props {
  templateId: string
  promptsRef: RetroBoardEditor_prompts$key
}

// From xl a retro is built on the board it will run on: one column per prompt and + for another
const RetroBoardEditor = (props: Props) => {
  const {templateId, promptsRef} = props
  const prompts = useFragment(
    graphql`
      fragment RetroBoardEditor_prompts on TemplatePrompt @relay(plural: true) {
        id
        sortOrder
        ...RetroBoardColumn_prompt
        ...EditableTemplatePrompt_prompts
        ...EditableTemplatePromptColor_prompts
      }
    `,
    promptsRef
  )
  const atmosphere = useAtmosphere()
  const {onError, onCompleted, submitMutation, submitting, error} = useMutationProps({
    errorDisplay: 'inline'
  })
  const addColumn = () => {
    const lastPrompt = prompts.at(-1)
    if (submitting || !lastPrompt) return
    submitMutation()
    AddTemplatePromptMutation(
      atmosphere,
      {templateId},
      {
        promptCount: prompts.length,
        sortOrder: positionAfter(lastPrompt.sortOrder),
        onError,
        onCompleted
      }
    )
  }
  return (
    <RetroColumnRow>
      {prompts.map((prompt) => (
        <RetroBoardColumn
          key={prompt.id}
          promptRef={prompt}
          prompts={prompts}
          canRemove={prompts.length > 1}
        />
      ))}
      {prompts.length < Threshold.MAX_REFLECTION_PROMPTS && (
        <div className='flex w-24 shrink-0 flex-col gap-2'>
          <button
            type='button'
            onClick={addColumn}
            disabled={submitting}
            className='flex max-h-150 flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-hairline-strong border-dashed bg-transparent font-semibold text-fg-secondary text-xs hover:bg-surface-hover disabled:opacity-50'
          >
            <Add className='text-xl' />
            Column
          </button>
          {error && <StyledError>{error.message}</StyledError>}
        </div>
      )}
    </RetroColumnRow>
  )
}

export default RetroBoardEditor
