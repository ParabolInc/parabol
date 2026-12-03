import type {Editor} from '@tiptap/react'
import {useEffect} from 'react'
import useAtmosphere from '../../hooks/useAtmosphere'
import {useTipTapTaskEditor} from '../../hooks/useTipTapTaskEditor'

interface Props {
  content: string
  teamId: string
  readOnly: boolean
  onModEnter: () => void
  onUploadSettled: () => void
  onEditorChange: (editor: Editor | null) => void
}

// Builds a task card's editor apart from the card, so a card can get one without remounting
const TaskEditorLoader = (props: Props) => {
  const {content, onEditorChange, ...options} = props
  const atmosphere = useAtmosphere()
  const {editor} = useTipTapTaskEditor(content, {atmosphere, ...options})
  useEffect(() => {
    onEditorChange(editor)
    return () => onEditorChange(null)
  }, [editor])
  return null
}

export default TaskEditorLoader
