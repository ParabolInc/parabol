import SendCommentButton from '../../components/SendCommentButton'
import SupportComposerField from './SupportComposerField'
import useSupportComposerEditor from './useSupportComposerEditor'

interface Props {
  placeholder: string
  isSubmitting: boolean
  onSend: (content: string, clearEditor: () => void) => void
}

const SupportComposer = ({placeholder, isSubmitting, onSend}: Props) => {
  const send = () => {
    if (!editor || editor.isEmpty || isSubmitting) return
    const sentContent = JSON.stringify(editor.getJSON())
    onSend(sentContent, () => {
      if (JSON.stringify(editor.getJSON()) === sentContent) editor.commands.clearOnSubmit()
    })
  }
  const {editor, isEmpty} = useSupportComposerEditor(placeholder, send)
  if (!editor) return null
  return (
    <SupportComposerField editor={editor}>
      <SendCommentButton
        commentSubmitState={isEmpty || isSubmitting ? 'idle' : 'typing'}
        onSubmit={send}
      />
    </SupportComposerField>
  )
}

export default SupportComposer
