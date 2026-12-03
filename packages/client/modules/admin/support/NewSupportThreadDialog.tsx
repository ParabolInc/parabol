import {useNavigate} from '@tanstack/react-router'
import {useState} from 'react'
import useCreateSupportThreadMutation from '../../../mutations/useCreateSupportThreadMutation'
import {Button} from '../../../ui/Button/Button'
import {Dialog} from '../../../ui/Dialog/Dialog'
import {DialogActions} from '../../../ui/Dialog/DialogActions'
import {DialogContent} from '../../../ui/Dialog/DialogContent'
import {DialogTitle} from '../../../ui/Dialog/DialogTitle'
import SupportComposerField from '../../support/SupportComposerField'
import useSupportComposerEditor from '../../support/useSupportComposerEditor'
import NewSupportThreadOrgField from './NewSupportThreadOrgField'
import NewSupportThreadOrgPreviewRoot from './NewSupportThreadOrgPreviewRoot'

interface Props {
  isOpen: boolean
  onClose: () => void
}

const NewSupportThreadDialog = ({isOpen, onClose}: Props) => {
  const [searchInput, setSearchInput] = useState('')
  const [pickedOrgId, setPickedOrgId] = useState<string | null>(null)
  const [readyOrgId, setReadyOrgId] = useState<string | null>(null)
  const [execute, submitting] = useCreateSupportThreadMutation()
  const navigate = useNavigate()
  const isPickedOrgReady = !!pickedOrgId && readyOrgId === pickedOrgId
  const send = () => {
    if (!editor || editor.isEmpty || !pickedOrgId || !isPickedOrgReady || submitting) return
    const content = JSON.stringify(editor.getJSON())
    execute(
      {variables: {orgId: pickedOrgId, content, isStaffStarted: true}},
      {
        onSuccess: (threadId) => {
          editor.commands.clearOnSubmit()
          setSearchInput('')
          setPickedOrgId(null)
          onClose()
          navigate({to: '/admin/support/$threadId', params: {threadId}, search: true})
        }
      }
    )
  }
  const {editor, isEmpty} = useSupportComposerEditor('Write a message', send)
  return (
    <Dialog isOpen={isOpen} onClose={onClose}>
      <DialogContent>
        <DialogTitle className='mb-4'>New thread</DialogTitle>
        <div className='flex flex-col gap-4'>
          <NewSupportThreadOrgField
            search={searchInput}
            onSearchChange={(search) => {
              setSearchInput(search)
              setPickedOrgId(null)
            }}
            pickedOrgId={pickedOrgId}
            onPick={setPickedOrgId}
          />
          {pickedOrgId && (
            <NewSupportThreadOrgPreviewRoot
              key={pickedOrgId}
              orgId={pickedOrgId}
              onReadyChange={(isReady) => setReadyOrgId(isReady ? pickedOrgId : null)}
            />
          )}
          {editor && <SupportComposerField editor={editor} label='Message' />}
        </div>
        <DialogActions>
          <Button variant='outline' size='md' onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant='dialogPrimary'
            size='md'
            disabled={!isPickedOrgReady || isEmpty || submitting}
            onClick={send}
          >
            Send
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  )
}

export default NewSupportThreadDialog
