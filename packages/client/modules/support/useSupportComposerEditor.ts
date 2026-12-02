import useEventCallback from '../../hooks/useEventCallback'
import {useTipTapCommentEditor} from '../../hooks/useTipTapCommentEditor'

const EMPTY_DOC = '{"type":"doc","content":[{"type":"paragraph"}]}'

const useSupportComposerEditor = (placeholder: string, onEnter: () => void) => {
  const stableEnter = useEventCallback(onEnter)
  const {editor} = useTipTapCommentEditor(EMPTY_DOC, {
    placeholder,
    onEnter: stableEnter,
    onEscape: () => editor?.commands.blur()
  })
  return {editor}
}

export default useSupportComposerEditor
