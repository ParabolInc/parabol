import SendCommentButton from '../../components/SendCommentButton'
import useIsEditing from '../../hooks/useIsEditing'
import SupportComposerField from './SupportComposerField'
import useSupportComposerEditor from './useSupportComposerEditor'

interface Props {
  placeholder: string
  isSubmitting: boolean
  onSend: (content: string, clearEditor: () => void) => void
  onTypingChange?: (isTyping: boolean) => void
}

const SupportComposer = ({placeholder, isSubmitting, onSend, onTypingChange}: Props) => {
  const send = () => {
    if (!editor || editor.isEmpty || isSubmitting) return
    const sentContent = JSON.stringify(editor.getJSON())
    onSend(sentContent, () => {
      if (JSON.stringify(editor.getJSON()) === sentContent) editor.commands.clearOnSubmit()
    })
  }
  const {editor, isEmpty} = useSupportComposerEditor(placeholder, send)
  useIsEditing({
    editor,
    onStartEditing: () => onTypingChange?.(true),
    onStopEditing: () => onTypingChange?.(false)
  })
  if (!editor) return null
  return (
    <SupportComposerField editor={editor} label={placeholder}>
      <SendCommentButton
        commentSubmitState={isEmpty || isSubmitting ? 'idle' : 'typing'}
        onSubmit={send}
      />
    </SupportComposerField>
  )
}

export default SupportComposer
