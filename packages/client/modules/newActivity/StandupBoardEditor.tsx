import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {StandupBoardEditor_prompts$key} from '../../__generated__/StandupBoardEditor_prompts.graphql'
import StyledError from '../../components/StyledError'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import AddTemplatePromptMutation from '../../mutations/AddTemplatePromptMutation'
import {positionAfter} from '../../shared/sortOrder'
import {Threshold} from '../../types/constEnums'
import {Button} from '../../ui/Button/Button'
import {Add} from '../../ui/icons'
import EditorStage from './EditorStage'
import StandupBoardQuestion from './StandupBoardQuestion'
import StandupComposer from './StandupComposer'
import StandupShareButton from './StandupShareButton'

interface Props {
  templateId: string
  promptsRef: StandupBoardEditor_prompts$key
}

const StandupBoardEditor = (props: Props) => {
  const {templateId, promptsRef} = props
  const prompts = useFragment(
    graphql`
      fragment StandupBoardEditor_prompts on TemplatePrompt @relay(plural: true) {
        id
        sortOrder
        ...StandupBoardQuestion_prompt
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
  const canAddQuestion = prompts.length < Threshold.MAX_STANDUP_PROMPTS
  return (
    <EditorStage
      action={
        <>
          {error && <StyledError>{error.message}</StyledError>}
          {canAddQuestion && (
            <Button
              variant='outline'
              size='md'
              onClick={addQuestion}
              disabled={submitting}
              className='shrink-0 gap-1.5'
            >
              <Add className='text-lg' />
              Add Question
            </Button>
          )}
        </>
      }
    >
      <div className='h-full overflow-y-auto'>
        <StandupComposer
          shareButton={<StandupShareButton questionCount={prompts.length} isEnabled={false} />}
        >
          {prompts.map((prompt) => (
            <StandupBoardQuestion
              key={prompt.id}
              promptRef={prompt}
              prompts={prompts}
              isOnlyQuestion={prompts.length === 1}
            />
          ))}
        </StandupComposer>
      </div>
    </EditorStage>
  )
}

export default StandupBoardEditor
