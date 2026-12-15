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
    <div className='flex flex-col gap-3'>
      <p className='m-0 text-fg-secondary text-sm'>
        Name each column and the question people answer in it. Use + to add a column.
      </p>
      <div className='flex min-h-96 gap-3'>
        {prompts.map((prompt) => (
          <RetroBoardColumn
            key={prompt.id}
            promptRef={prompt}
            prompts={prompts}
            canRemove={prompts.length > 1}
          />
        ))}
        {prompts.length < Threshold.MAX_REFLECTION_PROMPTS && (
          <button
            type='button'
            onClick={addColumn}
            disabled={submitting}
            className='flex w-24 shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-hairline-strong border-dashed bg-transparent font-semibold text-fg-secondary text-xs hover:bg-surface-hover disabled:opacity-50'
          >
            <Add className='text-xl' />
            Column
          </button>
        )}
      </div>
      {error && <StyledError>{error.message}</StyledError>}
    </div>
  )
}

export default RetroBoardEditor
