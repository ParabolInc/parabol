import {useNavigate} from '@tanstack/react-router'
import {useState} from 'react'
import type {TierEnum} from '../../../__generated__/SupportInboxPageQuery.graphql'
import useCreateSupportThreadMutation from '../../../mutations/useCreateSupportThreadMutation'
import type {CommentAttachmentsConfig} from '../../../tiptap/extensions/attachments/getCommentAttachmentExtensions'
import {Button} from '../../../ui/Button/Button'
import {Dialog} from '../../../ui/Dialog/Dialog'
import {DialogActions} from '../../../ui/Dialog/DialogActions'
import {DialogContent} from '../../../ui/Dialog/DialogContent'
import {DialogTitle} from '../../../ui/Dialog/DialogTitle'
import useSupportComposerEditor from '../../support/useSupportComposerEditor'
import useSupportSendGuard from '../../support/useSupportSendGuard'
import NewSupportThreadMessageField from './NewSupportThreadMessageField'
import NewSupportThreadOrgFieldset from './NewSupportThreadOrgFieldset'

interface Props {
  isOpen: boolean
  onClose: () => void
  viewerId: string
  highestTier: TierEnum
}

const NewSupportThreadDialog = ({isOpen, onClose, viewerId, highestTier}: Props) => {
  const [searchInput, setSearchInput] = useState('')
  const [pickedOrgId, setPickedOrgId] = useState<string | null>(null)
  const [readyOrgId, setReadyOrgId] = useState<string | null>(null)
  const [execute, submitting] = useCreateSupportThreadMutation()
  const navigate = useNavigate()
  const isPickedOrgReady = !!pickedOrgId && readyOrgId === pickedOrgId
  const sendNow = () => {
    if (!pickedOrgId || !isPickedOrgReady || submitting || !getEditorReadyToSend(sendNow)) return
    const orgId = pickedOrgId
    heldSend.hold((content, onSettled) => {
      execute(
        {variables: {orgId, content, isStaffStarted: true}},
        {
          onSuccess: (threadId) => {
            if (!onSettled(true)) return
            setSearchInput('')
            setPickedOrgId(null)
            onClose()
            navigate({to: '/admin/support/$threadId', params: {threadId}, search: true})
          },
          onFailure: () => onSettled(false)
        }
      )
    })
  }
  const send = () => {
    if (!isBoxLocked) sendNow()
  }
  const close = () => {
    heldSend.cancel()
    onClose()
  }
  const attachments: CommentAttachmentsConfig = {
    assetScope: 'User',
    scopeKey: viewerId,
    highestTier,
    acceptsFiles: true
  }
  const {editor, isEmpty} = useSupportComposerEditor('Write a message', send, attachments)
  const {heldSend, attachmentState, isBoxLocked, isCopyBlockingSend, getEditorReadyToSend} =
    useSupportSendGuard(editor)
  return (
    <Dialog isOpen={isOpen} onClose={close}>
      <DialogContent>
        <DialogTitle className='mb-4'>New thread</DialogTitle>
        <div className='flex flex-col gap-4'>
          <NewSupportThreadOrgFieldset
            disabled={isBoxLocked}
            search={searchInput}
            onSearchChange={setSearchInput}
            pickedOrgId={pickedOrgId}
            onPick={setPickedOrgId}
            onReadyOrgChange={setReadyOrgId}
          />
          {editor && (
            <NewSupportThreadMessageField
              editor={editor}
              attachments={attachments}
              isLocked={isBoxLocked}
              heldSend={heldSend}
              attachmentState={attachmentState}
            />
          )}
        </div>
        <DialogActions>
          <Button variant='outline' size='md' onClick={close}>
            Cancel
          </Button>
          <Button
            variant='dialogPrimary'
            size='md'
            disabled={
              !isPickedOrgReady || isEmpty || submitting || isBoxLocked || isCopyBlockingSend
            }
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
