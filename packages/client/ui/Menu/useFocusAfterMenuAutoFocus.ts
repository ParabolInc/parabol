import {type RefObject, useEffect} from 'react'

const useFocusAfterMenuAutoFocus = (
  elementRef: RefObject<HTMLElement | null>,
  isEnabled = true
) => {
  useEffect(() => {
    if (!isEnabled) return
    const frameId = requestAnimationFrame(() => elementRef.current?.focus())
    return () => cancelAnimationFrame(frameId)
  }, [elementRef, isEnabled])
}

export default useFocusAfterMenuAutoFocus
