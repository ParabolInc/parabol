import {useState} from 'react'
import StyledError from '../../components/StyledError'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import UpdateTemplatePromptDescriptionMutation from '../../mutations/UpdateTemplatePromptDescriptionMutation'

interface Props {
  promptId: string
  question: string
  description: string
}

const MAX_DESCRIPTION_LENGTH = 256

// a question's description, edited in its answer box where people see it as the placeholder
const StandupDescriptionInput = ({promptId, question, description}: Props) => {
  const [draft, setDraft] = useState<string | null>(null)
  const atmosphere = useAtmosphere()
  const {onError, onCompleted, submitMutation, submitting, error} = useMutationProps({
    errorDisplay: 'inline'
  })
  const saveDraft = () => {
    const nextDescription = (draft ?? description).trim()
    setDraft(null)
    if (submitting || nextDescription === description) return
    submitMutation()
    UpdateTemplatePromptDescriptionMutation(
      atmosphere,
      {promptId, description: nextDescription},
      {onError, onCompleted}
    )
  }
  return (
    <>
      <textarea
        value={draft ?? description}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={saveDraft}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          e.currentTarget.blur()
        }}
        maxLength={MAX_DESCRIPTION_LENGTH}
        aria-label={`Description in the answer box for “${question}”`}
        placeholder='Write your answer'
        className='field-sizing-content block w-full flex-1 resize-none bg-transparent px-3 pt-3 pb-2 text-fg-muted text-sm leading-5 outline-none'
      />
      {error && <StyledError className='px-3 pb-2'>{error.message}</StyledError>}
    </>
  )
}

export default StandupDescriptionInput
