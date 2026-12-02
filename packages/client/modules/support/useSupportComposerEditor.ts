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
  return {editor}
}

export default useSupportComposerEditor
