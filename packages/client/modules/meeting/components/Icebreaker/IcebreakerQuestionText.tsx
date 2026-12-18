import {EditorContent} from '@tiptap/react'
import {useEffect} from 'react'
import {useTipTapIcebreakerEditor} from '../../../../hooks/useTipTapIcebreakerEditor'
import useUpdateNewCheckInQuestionMutation from '../../../../mutations/useUpdateNewCheckInQuestionMutation'
import {isEqualWhenSerialized} from '../../../../shared/isEqualWhenSerialized'
import {cn} from '../../../../ui/cn'

interface Props {
  meetingId: string
  roundId: string
  checkInQuestion: string
  isEditable: boolean
  // bumped by the facilitator's pencil, to start editing
  editRequest: number
}

const IcebreakerQuestionText = (props: Props) => {
  const {meetingId, roundId, checkInQuestion, isEditable, editRequest} = props
  const {editor} = useTipTapIcebreakerEditor(checkInQuestion, {readOnly: !isEditable})
  useEffect(() => {
    if (editRequest > 0 && isEditable) editor?.commands.focus('end')
  }, [editRequest])
  const [updateQuestion] = useUpdateNewCheckInQuestionMutation()
  const saveTypedQuestion = () => {
    if (!editor || editor.isFocused) return
    const typedQuestion = editor.getJSON()
    if (isEqualWhenSerialized(typedQuestion, JSON.parse(checkInQuestion))) return
    updateQuestion({
      variables: {meetingId, roundId, checkInQuestion: JSON.stringify(typedQuestion)}
    })
  }
  return (
    <EditorContent
      editor={editor}
      onBlur={isEditable ? saveTypedQuestion : undefined}
      className={cn(
        'mt-2 font-semibold sidebar-left:text-2xl text-fg-primary text-xl leading-snug [&_.ProseMirror]:outline-hidden [&_.ProseMirror_p]:m-0',
        isEditable && '-mx-1 cursor-text rounded-md px-1 hover:bg-surface-hover'
      )}
    />
  )
}

export default IcebreakerQuestionText
