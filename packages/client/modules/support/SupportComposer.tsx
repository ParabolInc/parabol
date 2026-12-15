import {useEffect} from 'react'
import SendCommentButton from '../../components/SendCommentButton'
import useEventCallback from '../../hooks/useEventCallback'
import useIsEditing from '../../hooks/useIsEditing'
import type {CommentAttachmentsConfig} from '../../tiptap/extensions/attachments/getCommentAttachmentExtensions'
import getSupportAttachmentHint from './getSupportAttachmentHint'
import type {HeldSupportSend} from './holdSupportSend'
import SupportAddImageButton from './SupportAddImageButton'
import SupportAttachFileButton from './SupportAttachFileButton'
import SupportComposerField from './SupportComposerField'
import SupportHeldSendStatus from './SupportHeldSendStatus'
import useSupportComposerEditor from './useSupportComposerEditor'
import useSupportComposerQueue, {
  type SupportComposerQueueOptions,
  type SupportSendTarget
} from './useSupportComposerQueue'
import useSupportSendGuard from './useSupportSendGuard'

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
      if (isSubmitting) return
      const sendableEditor = getEditorReadyToSend(() => sendAs(sendTarget, sendHeld))
      if (!sendableEditor) return
      if (sendHeld) {
        heldSend.hold(sendHeld)
        return
      }
      if (queueSend(sendableEditor, sendTarget)) return
      const sentContent = JSON.stringify(sendableEditor.getJSON())
      const clearEditor = () => {
        if (JSON.stringify(sendableEditor.getJSON()) === sentContent) {
          sendableEditor.commands.clearOnSubmit()
        }
      }
      onSend?.(sentContent, clearEditor, sendTarget)
    }
  )
  const send = () => {
    if (isBoxLocked) return
    sendAs(
      sendQueue && {threadId: sendQueue.threadId, isInternal: sendQueue.isInternal},
      sendInPlace
    )
  }
  const {editor, isEmpty} = useSupportComposerEditor(placeholder, send, attachments)
  const {heldSend, attachmentState, isBoxLocked, isCopyBlockingSend, getEditorReadyToSend} =
    useSupportSendGuard(editor, onSendWaitingChange)
  const queueSend = useSupportComposerQueue(editor, sendQueue)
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
