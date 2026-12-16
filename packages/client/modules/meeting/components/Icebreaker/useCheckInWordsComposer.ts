import {useEffect, useState} from 'react'
import useUpdateCheckInResponseMutation from '../../../../mutations/useUpdateCheckInResponseMutation'

// words stay in the composer until the person sends them, then show as sent until they choose to edit
const useCheckInWordsComposer = (meetingId: string, savedWords: string, onSent?: () => void) => {
  const [updateResponse] = useUpdateCheckInResponseMutation()
  const [draft, setDraft] = useState(savedWords)
  const [isEditing, setIsEditing] = useState(false)
  const [sentWords, setSentWords] = useState<string | null>(null)
  const shownWords = sentWords ?? savedWords

  // the stage and the drawer both hold these words, so words sent from either show in both
  useEffect(() => {
    setSentWords(null)
    if (!isEditing) setDraft(savedWords)
  }, [savedWords])

  const send = () => {
    const words = draft.trim()
    setIsEditing(false)
    setDraft(words)
    if (words !== shownWords) {
      setSentWords(words)
      updateResponse({variables: {meetingId, response: {text: words}}})
    }
    onSent?.()
  }
  const edit = () => {
    setDraft(shownWords)
    setIsEditing(true)
  }
  const cancelEdit = () => {
    setDraft(shownWords)
    setIsEditing(false)
  }
  return {
    draft,
    setDraft,
    shownWords,
    isComposing: isEditing || !shownWords,
    isEditing,
    // in Your answer, Send also means done, so it works with nothing typed and closes the drawer
    canSend: !!onSent || !!draft.trim() || !!shownWords,
    send,
    edit,
    cancelEdit
  }
}

export default useCheckInWordsComposer
