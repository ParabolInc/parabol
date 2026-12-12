import type {Editor} from '@tiptap/react'
import {useState} from 'react'
import useEventCallback from '../../hooks/useEventCallback'
import {useTipTapCommentEditor} from '../../hooks/useTipTapCommentEditor'
import useUpdateSupportMessageMutation from '../../mutations/useUpdateSupportMessageMutation'
import {isEqualWhenSerialized} from '../../shared/isEqualWhenSerialized'

interface Options {
  messageId: string
  content: string
  canEdit: boolean
}

interface SupportMessageEditing {
  editor: Editor | null
  isEditing: boolean
  startEditing: () => void
  error: string | null
}

const useSupportMessageEditing = ({
  messageId,
  content,
  canEdit
}: Options): SupportMessageEditing => {
  const [contentAtEditStart, setContentAtEditStart] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [execute, submitting] = useUpdateSupportMessageMutation()
  const isEditing = contentAtEditStart !== null
  const close = () => {
    editor?.setEditable(false)
    setContentAtEditStart(null)
    setError(null)
  }
  const save = useEventCallback(() => {
    if (!editor || !isEditing || submitting) return
    const nextContentJSON = editor.getJSON()
    if (isEqualWhenSerialized(nextContentJSON, JSON.parse(content))) {
      close()
      return
    }
    execute({
      variables: {messageId, content: JSON.stringify(nextContentJSON)},
      onCompleted: close,
      onError: (mutationError) => setError(mutationError.message)
    })
  })
  const cancel = useEventCallback(() => {
    if (!editor || !isEditing) return
    editor.commands.setContent(JSON.parse(content))
    close()
  })
  const {editor} = useTipTapCommentEditor(contentAtEditStart ?? content, {
    readOnly: true,
    placeholder: 'Edit your message',
    onEnter: save,
    onEscape: cancel
  })
  const startEditing = () => {
    if (!editor || !canEdit) return
    setContentAtEditStart(content)
    setError(null)
    editor.setEditable(true)
    editor.commands.focus('end')
  }
  return {editor, isEditing, startEditing, error}
}

export default useSupportMessageEditing
