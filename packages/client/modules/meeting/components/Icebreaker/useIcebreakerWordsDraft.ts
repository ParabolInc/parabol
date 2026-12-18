import {type KeyboardEvent, useEffect, useRef, useState} from 'react'
import useUpdateIcebreakerResponseMutation from '../../../../mutations/useUpdateIcebreakerResponseMutation'

// words stay a draft until the person sends them; one they haven't touched follows words saved elsewhere, such as by Undo
const useIcebreakerWordsDraft = (
  meetingId: string,
  roundId: string,
  savedWords: string,
  onSent: () => void
) => {
  const [updateResponse] = useUpdateIcebreakerResponseMutation()
  const [draft, setDraft] = useState(savedWords)
  const isEditedRef = useRef(false)
  useEffect(() => {
    if (!isEditedRef.current) setDraft(savedWords)
  }, [savedWords])
  const changeDraft = (words: string) => {
    isEditedRef.current = true
    setDraft(words.replace(/\n/g, ' '))
  }
  const send = () => {
    const words = draft.trim()
    isEditedRef.current = false
    if (words !== savedWords)
      updateResponse({variables: {meetingId, roundId, response: {text: words}}})
    onSent()
  }
  const sendOnEnter = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
    e.preventDefault()
    send()
  }
  return {draft, changeDraft, send, sendOnEnter}
}

export default useIcebreakerWordsDraft
