import {useEffect} from 'react'
import useLocalStorageState from './useLocalStorageState'

const useRememberedFlag = (storageKey: string, answer: boolean | null) => {
  // The dashboard draws before its viewer loads, so until then this is the last answer on this device
  const [lastAnswer, setLastAnswer] = useLocalStorageState(storageKey, false)
  useEffect(() => {
    if (answer !== null) setLastAnswer(answer)
  }, [answer, setLastAnswer])
  return answer ?? lastAnswer
}

export default useRememberedFlag
