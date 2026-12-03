import {useEditorState} from '@tiptap/react'
import useEventCallback from '../../hooks/useEventCallback'
import {useTipTapCommentEditor} from '../../hooks/useTipTapCommentEditor'
import {emptyBlockContent} from '../../shared/tiptap/emptyBlockContent'

const useSupportComposerEditor = (placeholder: string, onEnter: () => void) => {
  const stableEnter = useEventCallback(onEnter)
  const {editor} = useTipTapCommentEditor(emptyBlockContent, {
    placeholder,
    onEnter: stableEnter,
    onEscape: () => editor?.commands.blur()
  })
  const isEmpty = useEditorState({editor, selector: ({editor}) => editor?.isEmpty ?? true})
  return {editor, isEmpty}
}

export default useSupportComposerEditor
