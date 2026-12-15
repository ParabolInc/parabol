import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {StandupQuestionList_prompts$key} from '../../__generated__/StandupQuestionList_prompts.graphql'
import StyledError from '../../components/StyledError'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import AddTemplatePromptMutation from '../../mutations/AddTemplatePromptMutation'
import {positionAfter} from '../../shared/sortOrder'
import {Threshold} from '../../types/constEnums'
import {Add} from '../../ui/icons'
import StandupQuestionRow from './StandupQuestionRow'

interface Props {
  templateId: string
  promptsRef: StandupQuestionList_prompts$key
}

const StandupQuestionList = (props: Props) => {
  const {templateId, promptsRef} = props
  const prompts = useFragment(
    graphql`
      fragment StandupQuestionList_prompts on TemplatePrompt @relay(plural: true) {
        id
        sortOrder
        ...StandupQuestionRow_prompt
        ...EditableTemplatePrompt_prompts
      }
    `,
    promptsRef
  )
  const atmosphere = useAtmosphere()
  const {onError, onCompleted, submitMutation, submitting, error} = useMutationProps({
    errorDisplay: 'inline'
  })
  const addQuestion = () => {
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
    <div className='flex flex-col gap-5'>
      <p className='m-0 text-fg-secondary text-sm'>
        Each question’s description sits in its answer box, the way people see it when they write
        their update.
      </p>
      {prompts.map((prompt) => (
        <StandupQuestionRow
          key={prompt.id}
          promptRef={prompt}
          promptsRef={prompts}
          canRemove={prompts.length > 1}
        />
      ))}
      {prompts.length < Threshold.MAX_STANDUP_PROMPTS && (
        <button
          type='button'
          onClick={addQuestion}
          disabled={submitting}
          className='flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-hairline-strong border-dashed bg-transparent font-semibold text-fg-primary text-sm hover:bg-surface-hover disabled:opacity-50'
        >
          <Add className='text-lg' />
          Add question
        </button>
      )}
      {error && <StyledError>{error.message}</StyledError>}
    </div>
  )
}

export default StandupQuestionList
