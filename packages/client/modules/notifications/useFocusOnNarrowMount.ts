import {useEffect, useRef} from 'react'
import useBreakpoint from '../../hooks/useBreakpoint'
import {Breakpoint} from '../../types/constEnums'

const useFocusOnNarrowMount = <FocusTarget extends HTMLElement>() => {
  const isWide = useBreakpoint(Breakpoint.SIDEBAR_LEFT)
  const focusTargetRef = useRef<FocusTarget>(null)
  useEffect(() => {
    if (!isWide) focusTargetRef.current?.focus()
  }, [])
  return focusTargetRef
}

export default useFocusOnNarrowMount
