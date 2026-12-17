import {useEffect} from 'react'
import useLocalStorageState from './useLocalStorageState'

const LEARNED_EVENT = 'rememberedFlagLearned'
const ASKED_EVENT = 'rememberedFlagAsked'

interface LearnedDetail {
  storageKey: string
  answer: boolean
}

const announce = (storageKey: string, answer: boolean) =>
  window.dispatchEvent(
    new window.CustomEvent<LearnedDetail>(LEARNED_EVENT, {detail: {storageKey, answer}})
  )

const useRememberedFlag = (storageKey: string, answer: boolean | null) => {
  // The dashboard draws before its viewer loads, so until then this is the last answer on this device
  const [lastAnswer, setLastAnswer] = useLocalStorageState(storageKey, false)
  // A part of the page without the viewer, such as a layout, takes the answer from a part that has
  // it. It asks when it starts listening, in case that part learned the answer before it mounted
  useEffect(() => {
    if (answer === null) return
    setLastAnswer(answer)
    announce(storageKey, answer)
    const onAsked = (event: Event) => {
      if ((event as CustomEvent<string>).detail === storageKey) announce(storageKey, answer)
    }
    window.addEventListener(ASKED_EVENT, onAsked)
    return () => window.removeEventListener(ASKED_EVENT, onAsked)
  }, [answer, storageKey, setLastAnswer])
  useEffect(() => {
    if (answer !== null) return
    const onLearned = (event: Event) => {
      const {detail} = event as CustomEvent<LearnedDetail>
      if (detail.storageKey === storageKey) setLastAnswer(detail.answer)
    }
    window.addEventListener(LEARNED_EVENT, onLearned)
    window.dispatchEvent(new window.CustomEvent<string>(ASKED_EVENT, {detail: storageKey}))
    return () => window.removeEventListener(LEARNED_EVENT, onLearned)
  }, [answer, storageKey, setLastAnswer])
  return answer ?? lastAnswer
}

export default useRememberedFlag
