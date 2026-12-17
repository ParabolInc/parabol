import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {RetroBoardEditor_prompts$key} from '../../__generated__/RetroBoardEditor_prompts.graphql'
import StyledError from '../../components/StyledError'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import AddTemplatePromptMutation from '../../mutations/AddTemplatePromptMutation'
import {positionAfter} from '../../shared/sortOrder'
import {Threshold} from '../../types/constEnums'
import {Button} from '../../ui/Button/Button'
import {Add} from '../../ui/icons'
import EditorStage from './EditorStage'
import RetroBoardColumn from './RetroBoardColumn'
import RetroColumnRow from './RetroColumnRow'

interface Props {
  templateId: string
  promptsRef: RetroBoardEditor_prompts$key
}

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
  const canAddColumn = prompts.length < Threshold.MAX_REFLECTION_PROMPTS
  return (
    <EditorStage
      action={
        <>
          {error && <StyledError>{error.message}</StyledError>}
          {canAddColumn && (
            <Button
              variant='outline'
              size='md'
              onClick={addColumn}
              disabled={submitting}
              className='shrink-0 gap-1.5'
            >
              <Add className='text-lg' />
              Add Column
            </Button>
          )}
        </>
      }
    >
      <div className='h-full overflow-x-auto p-4'>
        <RetroColumnRow>
          {prompts.map((prompt) => (
            <RetroBoardColumn
              key={prompt.id}
              promptRef={prompt}
              prompts={prompts}
              canRemove={prompts.length > 1}
            />
          ))}
        </RetroColumnRow>
      </div>
    </EditorStage>
  )
}

export default RetroBoardEditor
