import SendCommentButton from '../../components/SendCommentButton'
import useIsEditing from '../../hooks/useIsEditing'
import type {CommentAttachmentsConfig} from '../../tiptap/extensions/attachments/getCommentAttachmentExtensions'
import {getPendingAttachmentInserts} from '../../tiptap/extensions/attachments/uploadCommentAttachmentFiles'
import getSupportAttachmentHint from './getSupportAttachmentHint'
import removeFileUploadNodes from './removeFileUploadNodes'
import SupportAddImageButton from './SupportAddImageButton'
import SupportComposerField from './SupportComposerField'
import SupportComposerHint from './SupportComposerHint'
import useComposerAttachmentState from './useComposerAttachmentState'
import useSupportComposerEditor from './useSupportComposerEditor'
import useSupportComposerQueue, {type SupportComposerQueueOptions} from './useSupportComposerQueue'

interface Props {
  placeholder: string
  isSubmitting: boolean
  onSend: (content: string, clearEditor: () => void) => void
  onTypingChange?: (isTyping: boolean) => void
  attachments?: CommentAttachmentsConfig
  showImageButton?: boolean
  sendQueue?: SupportComposerQueueOptions
}

const SupportComposer = (props: Props) => {
  const {placeholder, isSubmitting, onSend, onTypingChange, attachments, sendQueue} = props
  const {showImageButton = false} = props
  const send = () => {
    if (!editor || isSubmitting || isCopyBlockingSend) return
    const pendingInserts = getPendingAttachmentInserts(editor)
    if (pendingInserts) {
      pendingInserts.then(sendWhenInserted, sendWhenInserted)
      return
    }
    removeFileUploadNodes(editor)
    if (editor.isEmpty) return
    if (queueSend(editor)) return
    const sentContent = JSON.stringify(editor.getJSON())
    onSend(sentContent, () => {
      if (JSON.stringify(editor.getJSON()) === sentContent) editor.commands.clearOnSubmit()
    })
  }
  const {
    editor,
    isEmpty,
    onEnter: sendWhenInserted
  } = useSupportComposerEditor(placeholder, send, attachments)
  const queueSend = useSupportComposerQueue(editor, sendQueue)
  const attachmentState = useComposerAttachmentState(editor)
  const isCopyBlockingSend =
    attachmentState.copyingImageCount > 0 || attachmentState.failedCopyCount > 0
  useIsEditing({
    editor,
    onStartEditing: () => onTypingChange?.(true),
    onStopEditing: () => onTypingChange?.(false)
  })
  if (!editor) return null
  return (
    <div className='flex flex-col'>
      <SupportComposerField editor={editor} label={placeholder} attachments={attachments}>
        {attachments && showImageButton && <SupportAddImageButton editor={editor} />}
        <SendCommentButton
          commentSubmitState={isEmpty || isSubmitting || isCopyBlockingSend ? 'idle' : 'typing'}
          onSubmit={send}
        />
      </SupportComposerField>
      {attachments && <SupportComposerHint hint={getSupportAttachmentHint(attachmentState)} />}
    </div>
  )
}

export default SupportComposer
