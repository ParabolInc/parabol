import {useNavigate} from '@tanstack/react-router'
import {useState} from 'react'
import type {TierEnum} from '../../../__generated__/SupportInboxPageQuery.graphql'
import useCreateSupportThreadMutation from '../../../mutations/useCreateSupportThreadMutation'
import type {CommentAttachmentsConfig} from '../../../tiptap/extensions/attachments/getCommentAttachmentExtensions'
import {getPendingAttachmentInserts} from '../../../tiptap/extensions/attachments/uploadCommentAttachmentFiles'
import {Button} from '../../../ui/Button/Button'
import {Dialog} from '../../../ui/Dialog/Dialog'
import {DialogActions} from '../../../ui/Dialog/DialogActions'
import {DialogContent} from '../../../ui/Dialog/DialogContent'
import {DialogTitle} from '../../../ui/Dialog/DialogTitle'
import getSupportAttachmentHint from '../../support/getSupportAttachmentHint'
import removeFileUploadNodes from '../../support/removeFileUploadNodes'
import SupportAttachFileButton from '../../support/SupportAttachFileButton'
import SupportComposerField from '../../support/SupportComposerField'
import SupportHeldSendStatus from '../../support/SupportHeldSendStatus'
import useComposerAttachmentState from '../../support/useComposerAttachmentState'
import useHeldSupportSend from '../../support/useHeldSupportSend'
import useLockWhileInserting from '../../support/useLockWhileInserting'
import useSupportComposerEditor from '../../support/useSupportComposerEditor'
import NewSupportThreadOrgField from './NewSupportThreadOrgField'
import NewSupportThreadOrgPreviewRoot from './NewSupportThreadOrgPreviewRoot'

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
  const send = () => {
    if (!editor || editor.isDestroyed || !pickedOrgId || !isPickedOrgReady || submitting) return
    if (isLocked || heldSend.isHolding || isCopyBlockingSend) return
    const pendingInserts = getPendingAttachmentInserts(editor)
    if (pendingInserts) {
      lockUntil(pendingInserts, send)
      return
    }
    removeFileUploadNodes(editor)
    if (editor.isEmpty) return
    const orgId = pickedOrgId
    heldSend.hold((content, onSettled) => {
      execute(
        {variables: {orgId, content, isStaffStarted: true}},
        {
          onSuccess: (threadId) => {
            onSettled(true)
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
  const {isLocked, lockUntil} = useLockWhileInserting(editor, undefined)
  const heldSend = useHeldSupportSend(editor)
  const isBoxLocked = isLocked || heldSend.isHolding
  const attachmentState = useComposerAttachmentState(editor)
  const isCopyBlockingSend =
    attachmentState.copyingImageCount > 0 || attachmentState.failedCopyCount > 0
  return (
    <Dialog isOpen={isOpen} onClose={close}>
      <DialogContent>
        <DialogTitle className='mb-4'>New thread</DialogTitle>
        <div className='flex flex-col gap-4'>
          <fieldset
            disabled={heldSend.isHolding}
            className='m-0 flex min-w-0 flex-col gap-4 border-0 p-0'
          >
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
          </fieldset>
          {editor && (
            <div className='flex flex-col'>
              <SupportComposerField
                editor={editor}
                label='Message'
                attachments={attachments}
                isLocked={isBoxLocked}
              >
                <SupportAttachFileButton editor={editor} disabled={isBoxLocked} />
              </SupportComposerField>
              <SupportHeldSendStatus
                heldSend={heldSend}
                hint={getSupportAttachmentHint(attachmentState)}
              />
            </div>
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
