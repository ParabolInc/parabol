import type {Editor} from '@tiptap/react'
import {type RefObject, useEffect, useRef, useState} from 'react'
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
  actionsTriggerRef: RefObject<HTMLButtonElement | null>
}

const useSupportMessageEditing = ({
  messageId,
  content,
  canEdit
}: Options): SupportMessageEditing => {
  const [contentAtEditStart, setContentAtEditStart] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [execute, submitting] = useUpdateSupportMessageMutation()
  const actionsTriggerRef = useRef<HTMLButtonElement>(null)
  const isReturningFocusRef = useRef(false)
  const isEditing = contentAtEditStart !== null
  const save = useEventCallback(() => {
    if (!editor || contentAtEditStart === null || submitting) return
    const nextContentJSON = editor.getJSON()
    if (isEqualWhenSerialized(nextContentJSON, JSON.parse(contentAtEditStart))) {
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
  const close = () => {
    isReturningFocusRef.current = !!editor?.isFocused
    editor?.setEditable(false)
    setContentAtEditStart(null)
    setError(null)
  }
  useEffect(() => {
    if (!editor || !error) return
    const clearError = () => setError(null)
    editor.on('update', clearError)
    return () => {
      editor.off('update', clearError)
    }
  }, [editor, error])
  useEffect(() => {
    if (isEditing || !isReturningFocusRef.current) return
    isReturningFocusRef.current = false
    actionsTriggerRef.current?.focus()
  }, [isEditing])
  const startEditing = () => {
    if (!editor || !canEdit) return
    setContentAtEditStart(content)
    setError(null)
    editor.setEditable(true)
    editor.commands.focus('end')
  }
  return {editor, isEditing, startEditing, error, actionsTriggerRef}
}

export default useSupportMessageEditing
