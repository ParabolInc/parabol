import SendCommentButton from '../../components/SendCommentButton'
import useIsEditing from '../../hooks/useIsEditing'
import type {CommentAttachmentsConfig} from '../../tiptap/extensions/attachments/getCommentAttachmentExtensions'
import getSupportAttachmentHint from './getSupportAttachmentHint'
import removeFileUploadNodes from './removeFileUploadNodes'
import SupportAddImageButton from './SupportAddImageButton'
import SupportComposerField from './SupportComposerField'
import SupportComposerHint from './SupportComposerHint'
import useComposerAttachmentState from './useComposerAttachmentState'
import useSupportComposerEditor from './useSupportComposerEditor'

interface Props {
  placeholder: string
  isSubmitting: boolean
  onSend: (content: string, clearEditor: () => void) => void
  onTypingChange?: (isTyping: boolean) => void
  attachments?: CommentAttachmentsConfig
  showImageButton?: boolean
}

const SupportComposer = (props: Props) => {
  const {placeholder, isSubmitting, onSend, onTypingChange, attachments} = props
  const {showImageButton = false} = props
  const send = () => {
    if (!editor || isSubmitting || isCopyBlockingSend) return
    removeFileUploadNodes(editor)
    if (editor.isEmpty) return
    const sentContent = JSON.stringify(editor.getJSON())
    onSend(sentContent, () => {
      if (JSON.stringify(editor.getJSON()) === sentContent) editor.commands.clearOnSubmit()
    })
  }
  const {editor, isEmpty} = useSupportComposerEditor(placeholder, send, attachments)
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
