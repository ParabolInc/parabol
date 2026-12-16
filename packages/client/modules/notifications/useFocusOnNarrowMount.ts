import {type RefObject, useEffect, useRef} from 'react'
import useBreakpoint from '../../hooks/useBreakpoint'
import {Breakpoint} from '../../types/constEnums'

const useFocusOnNarrowMount = <FocusTarget extends HTMLElement>(
  givenFocusTargetRef?: RefObject<FocusTarget | null>
) => {
  const isWide = useBreakpoint(Breakpoint.SIDEBAR_LEFT)
  const ownFocusTargetRef = useRef<FocusTarget>(null)
  const focusTargetRef = givenFocusTargetRef ?? ownFocusTargetRef
  useEffect(() => {
    if (!isWide) focusTargetRef.current?.focus()
  }, [])
  return focusTargetRef
}

export default useFocusOnNarrowMount
