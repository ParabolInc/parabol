import {useEffect, useRef, useState} from 'react'
import useUpdateCheckInResponseMutation from '../../../../mutations/useUpdateCheckInResponseMutation'

const SAVE_DELAY_MS = 700

// the words stay local while the viewer types, and save once they pause, leave the field or the turn moves on
type DraftField = 'text' | 'notes' | 'spectrumStartLabel' | 'spectrumEndLabel'

const useCheckInAnswerDraft = (meetingId: string, field: DraftField, savedWords: string) => {
  const [updateResponse] = useUpdateCheckInResponseMutation()
  const [draft, setDraft] = useState(savedWords)
  const lastSentRef = useRef(savedWords)
  const pendingWordsRef = useRef<string | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined)

  const save = (words: string) => {
    clearTimeout(timerRef.current)
    pendingWordsRef.current = null
    if (words === lastSentRef.current) return
    lastSentRef.current = words
    updateResponse({variables: {meetingId, response: {[field]: words}}})
  }
  const saveRef = useRef(save)
  saveRef.current = save

  useEffect(
    () => () => {
      if (pendingWordsRef.current !== null) saveRef.current(pendingWordsRef.current)
    },
    []
  )

  const onChange = (words: string) => {
    setDraft(words)
    pendingWordsRef.current = words
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => save(words), SAVE_DELAY_MS)
  }
  return {draft, onChange, onBlur: () => save(draft)}
}

export default useCheckInAnswerDraft
