import EditableText from '../../../components/EditableText'
import useAtmosphere from '../../../hooks/useAtmosphere'
import useMutationProps from '../../../hooks/useMutationProps'
import UpdateTemplatePromptDescriptionMutation from '../../../mutations/UpdateTemplatePromptDescriptionMutation'
import {cn} from '../../../ui/cn'
import Legitity from '../../../validation/Legitity'

interface Props {
  isOwner: boolean
  description: string
  promptId: string
  onEditingChange: (isEditing: boolean) => void
  className?: string
}

const EditableTemplateDescription = (props: Props) => {
  const {isOwner, description, promptId, onEditingChange, className} = props
  const atmosphere = useAtmosphere()
  const {onError, error, onCompleted, submitMutation, submitting} = useMutationProps({
    errorDisplay: 'inline'
  })

  const handleSubmit = (rawQuestion: string) => {
    if (submitting) return
    const {error, value: description = ''} = validate(rawQuestion)
    if (error) return
    submitMutation()
    UpdateTemplatePromptDescriptionMutation(
      atmosphere,
      {promptId, description},
      {onError, onCompleted}
    )
  }

  const legitify = (value: string) => {
    return new Legitity(value).trim().max(256, 'That description is probably long enough')
  }

  const validate = (rawValue: string) => {
    const res = legitify(rawValue)
    if (res.error) {
      if (error?.message !== res.error) {
        onError(new Error(res.error))
      }
    } else {
      onCompleted()
    }
    return res
  }

  const onEditChange = (isEditing: boolean) => {
    onEditingChange && onEditingChange(isEditing)
  }

  return (
    <EditableText
      className={cn('text-xs leading-6', className)}
      isWrap
      disabled={!isOwner}
      error={error?.message}
      hideIcon
      handleSubmit={handleSubmit}
      initialValue={description}
      maxLength={256}
      validate={validate}
      placeholder={'Description'}
      onEditingChange={onEditChange}
    />
  )
}

export default EditableTemplateDescription
