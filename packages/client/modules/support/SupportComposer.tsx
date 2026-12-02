import {useEditorState} from '@tiptap/react'
import SendCommentButton from '../../components/SendCommentButton'
import {TipTapEditor} from '../../components/TipTapEditor/TipTapEditor'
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
  const {editor} = useSupportComposerEditor(placeholder, send)
  const isEmpty = useEditorState({editor, selector: ({editor}) => editor?.isEmpty ?? true})
  if (!editor) return null
  return (
    <div className='flex items-end rounded-md border border-hairline-field bg-surface-input'>
      <TipTapEditor
        editor={editor}
        className='max-h-60 min-w-0 grow overflow-auto px-3 py-3 text-fg-primary'
      />
      <SendCommentButton
        commentSubmitState={isEmpty || isSubmitting ? 'idle' : 'typing'}
        onSubmit={send}
      />
    </div>
  )
}

export default SupportComposer
