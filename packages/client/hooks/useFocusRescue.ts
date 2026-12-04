import {useEffect, useRef} from 'react'

const useFocusRescue = <T extends HTMLElement>(isFocusHolderShown: boolean) => {
  const focusTargetRef = useRef<T>(null)
  const wasFocusHolderShownRef = useRef(isFocusHolderShown)
  useEffect(() => {
    if (
      wasFocusHolderShownRef.current &&
      !isFocusHolderShown &&
      document.activeElement === document.body
    ) {
      focusTargetRef.current?.focus()
    }
    wasFocusHolderShownRef.current = isFocusHolderShown
  }, [isFocusHolderShown])
  return focusTargetRef
}

export default useFocusRescue
