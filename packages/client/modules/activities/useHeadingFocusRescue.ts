import {useEffect, useRef} from 'react'

const useHeadingFocusRescue = (isBarShown: boolean) => {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const wasBarShownRef = useRef(isBarShown)
  useEffect(() => {
    if (wasBarShownRef.current && !isBarShown && document.activeElement === document.body) {
      headingRef.current?.focus()
    }
    wasBarShownRef.current = isBarShown
  }, [isBarShown])
  return headingRef
}

export default useHeadingFocusRescue
