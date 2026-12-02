import {useEffect, useRef} from 'react'

const useHeadingFocusRescue = (isFocusHolderShown: boolean) => {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const wasFocusHolderShownRef = useRef(isFocusHolderShown)
  useEffect(() => {
    if (
      wasFocusHolderShownRef.current &&
      !isFocusHolderShown &&
      document.activeElement === document.body
    ) {
      headingRef.current?.focus()
    }
    wasFocusHolderShownRef.current = isFocusHolderShown
  }, [isFocusHolderShown])
  return headingRef
}

export default useHeadingFocusRescue
