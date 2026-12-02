import {type RefObject, useEffect} from 'react'

const useHoldFocusThroughDoubleClick = (
  rootRef: RefObject<HTMLElement | null>,
  isActive: boolean
) => {
  useEffect(() => {
    const root = rootRef.current
    if (!isActive || !root) return
    const cancelDoubleClick = (event: MouseEvent) => {
      if (event.detail > 1) event.preventDefault()
    }
    root.addEventListener('mousedown', cancelDoubleClick, {capture: true})
    return () => root.removeEventListener('mousedown', cancelDoubleClick, {capture: true})
  }, [rootRef, isActive])
}

export default useHoldFocusThroughDoubleClick
