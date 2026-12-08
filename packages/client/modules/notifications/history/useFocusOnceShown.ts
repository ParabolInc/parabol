import {useCallback, useEffect, useRef, useState} from 'react'

const useFocusOnceShown = <FocusTarget extends HTMLElement>(isShown: boolean) => {
  const focusTargetRef = useRef<FocusTarget>(null)
  const [isFocusDue, setIsFocusDue] = useState(false)
  useEffect(() => {
    if (!isFocusDue || !isShown) return
    focusTargetRef.current?.focus()
    setIsFocusDue(false)
  }, [isFocusDue, isShown])
  const focusOnceShown = useCallback(() => setIsFocusDue(true), [])
  return [focusTargetRef, focusOnceShown] as const
}

export default useFocusOnceShown
