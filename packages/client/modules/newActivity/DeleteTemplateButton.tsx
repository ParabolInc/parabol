import {useState} from 'react'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import StyledError from '../../components/StyledError'
import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import RemovePokerTemplateMutation from '../../mutations/RemovePokerTemplateMutation'
import RemovePromptTemplateMutation from '../../mutations/RemovePromptTemplateMutation'
import {Button} from '../../ui/Button/Button'
import {Dialog} from '../../ui/Dialog/Dialog'
import {DialogActions} from '../../ui/Dialog/DialogActions'
import {DialogContent} from '../../ui/Dialog/DialogContent'
import {DialogDescription} from '../../ui/Dialog/DialogDescription'
import {DialogTitle} from '../../ui/Dialog/DialogTitle'
import {Delete} from '../../ui/icons'

interface Props {
  templateId: string
  type: MeetingTypeEnum
  onDeleted: () => void
}

const DeleteTemplateButton = (props: Props) => {
  const {templateId, type, onDeleted} = props
  const [isOpen, setIsOpen] = useState(false)
  const atmosphere = useAtmosphere()
  const {onError, onCompleted, submitMutation, submitting, error} = useMutationProps({
    errorDisplay: 'inline'
  })
  const deleteTemplate = () => {
    if (submitting) return
    submitMutation()
    const removeTemplate =
      type === 'poker' ? RemovePokerTemplateMutation : RemovePromptTemplateMutation
    removeTemplate(
      atmosphere,
      {templateId},
      {
        onError,
        onCompleted: (res, errors) => {
          onCompleted(res, errors)
          if (errors?.length) return
          setIsOpen(false)
          onDeleted()
        }
      }
    )
  }
  return (
    <>
      <Button
        variant='outline'
        size='md'
        shape='icon'
        aria-label='Delete template'
        onClick={() => setIsOpen(true)}
      >
        <Delete className='text-lg' />
      </Button>
      <Dialog isOpen={isOpen} onClose={() => setIsOpen(false)}>
        <DialogContent className='md:max-w-md'>
          <DialogTitle>Delete this template?</DialogTitle>
          <DialogDescription>Meetings that already used it keep what they had.</DialogDescription>
          {error && <StyledError>{error.message}</StyledError>}
          <DialogActions>
            <Button variant='outline' size='md' onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button variant='primary' size='md' onClick={deleteTemplate} disabled={submitting}>
              Delete template
            </Button>
          </DialogActions>
        </DialogContent>
      </Dialog>
    </>
  )
}

export default DeleteTemplateButton
