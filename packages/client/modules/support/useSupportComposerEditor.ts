import {useEditorState} from '@tiptap/react'
import useEventCallback from '../../hooks/useEventCallback'
import {useTipTapCommentEditor} from '../../hooks/useTipTapCommentEditor'
import {emptyBlockContent} from '../../shared/tiptap/emptyBlockContent'
import type {CommentAttachmentsConfig} from '../../tiptap/extensions/attachments/getCommentAttachmentExtensions'

const useSupportComposerEditor = (
  placeholder: string,
  onEnter: () => void,
  attachments?: CommentAttachmentsConfig
) => {
  const stableEnter = useEventCallback(onEnter)
  const {editor} = useTipTapCommentEditor(emptyBlockContent, {
    placeholder,
    onEnter: stableEnter,
    onEscape: () => editor?.commands.blur(),
    attachments
  })
  const isEmpty = useEditorState({editor, selector: ({editor}) => editor?.isEmpty ?? true})
  return {editor, isEmpty, onEnter: stableEnter}
}

export default useSupportComposerEditor
