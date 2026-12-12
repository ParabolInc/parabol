import {useEffect} from 'react'
import SendCommentButton from '../../components/SendCommentButton'
import useEventCallback from '../../hooks/useEventCallback'
import useIsEditing from '../../hooks/useIsEditing'
import type {CommentAttachmentsConfig} from '../../tiptap/extensions/attachments/getCommentAttachmentExtensions'
import {getPendingAttachmentInserts} from '../../tiptap/extensions/attachments/uploadCommentAttachmentFiles'
import getSupportAttachmentHint from './getSupportAttachmentHint'
import type {HeldSupportSend} from './holdSupportSend'
import removeFileUploadNodes from './removeFileUploadNodes'
import SupportAddImageButton from './SupportAddImageButton'
import SupportAttachFileButton from './SupportAttachFileButton'
import SupportComposerField from './SupportComposerField'
import SupportHeldSendStatus from './SupportHeldSendStatus'
import useComposerAttachmentState from './useComposerAttachmentState'
import useHeldSupportSend from './useHeldSupportSend'
import useLockWhileInserting from './useLockWhileInserting'
import useSupportComposerEditor from './useSupportComposerEditor'
import useSupportComposerQueue, {
  type SupportComposerQueueOptions,
  type SupportSendTarget
} from './useSupportComposerQueue'

interface Props {
  placeholder: string
  isSubmitting: boolean
  onSend?: (
    content: string,
    clearEditor: () => void,
    sendTarget: SupportSendTarget | undefined
  ) => void
  sendInPlace?: HeldSupportSend
  onTypingChange?: (isTyping: boolean) => void
  attachments?: CommentAttachmentsConfig
  showImageButton?: boolean
  sendQueue?: SupportComposerQueueOptions
  onSendWaitingChange?: (isWaiting: boolean) => void
  onAttachmentCountChange?: (count: number) => void
}

const SupportComposer = (props: Props) => {
  const {placeholder, isSubmitting, onSend, onTypingChange, attachments, sendQueue} = props
  const {showImageButton = false, sendInPlace, onSendWaitingChange, onAttachmentCountChange} = props
  const sendAs = useEventCallback(
    (sendTarget: SupportSendTarget | undefined, sendHeld: HeldSupportSend | undefined) => {
      if (!editor || editor.isDestroyed || isSubmitting || isCopyBlockingSend) return
      const pendingInserts = getPendingAttachmentInserts(editor)
      if (pendingInserts) {
        lockUntil(pendingInserts, () => sendAs(sendTarget, sendHeld))
        return
      }
      removeFileUploadNodes(editor)
      if (editor.isEmpty) return
      if (sendHeld) {
        heldSend.hold(sendHeld)
        return
      }
      if (queueSend(editor, sendTarget)) return
      const sentContent = JSON.stringify(editor.getJSON())
      const clearEditor = () => {
        if (JSON.stringify(editor.getJSON()) === sentContent) editor.commands.clearOnSubmit()
      }
      onSend?.(sentContent, clearEditor, sendTarget)
    }
  )
  const send = () => {
    if (isLocked || heldSend.isHolding) return
    sendAs(
      sendQueue && {threadId: sendQueue.threadId, isInternal: sendQueue.isInternal},
      sendInPlace
    )
  }
  const {editor, isEmpty} = useSupportComposerEditor(placeholder, send, attachments)
  const {isLocked, lockUntil} = useLockWhileInserting(editor, onSendWaitingChange)
  const heldSend = useHeldSupportSend(editor, onSendWaitingChange)
  const isBoxLocked = isLocked || heldSend.isHolding
  const queueSend = useSupportComposerQueue(editor, sendQueue)
  const attachmentState = useComposerAttachmentState(editor)
  const isCopyBlockingSend =
    attachmentState.copyingImageCount > 0 || attachmentState.failedCopyCount > 0
  const {attachmentCount} = attachmentState
  useEffect(() => {
    onAttachmentCountChange?.(attachmentCount)
  }, [attachmentCount])
  const assetScope = attachments?.assetScope
  useEffect(() => {
    const fileUpload = editor?.storage.fileUpload
    if (fileUpload && assetScope) fileUpload.assetScope = assetScope
  }, [editor, assetScope])
  useIsEditing({
    editor,
    onStartEditing: () => onTypingChange?.(true),
    onStopEditing: () => onTypingChange?.(false)
  })
  if (!editor) return null
  return (
    <div className='flex flex-col'>
      <SupportComposerField
        editor={editor}
        label={placeholder}
        attachments={attachments}
        isLocked={isBoxLocked}
      >
        {attachments && showImageButton && (
          <SupportAddImageButton editor={editor} disabled={isBoxLocked} />
        )}
        {attachments?.acceptsFiles && (
          <SupportAttachFileButton editor={editor} disabled={isBoxLocked} />
        )}
        <SendCommentButton
          commentSubmitState={
            isEmpty || isSubmitting || isCopyBlockingSend || isBoxLocked ? 'idle' : 'typing'
          }
          onSubmit={send}
        />
      </SupportComposerField>
      {attachments && (
        <SupportHeldSendStatus
          heldSend={heldSend}
          hint={getSupportAttachmentHint(attachmentState)}
        />
      )}
    </div>
  )
}

export default SupportComposer
