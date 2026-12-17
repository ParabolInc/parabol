import {type RefObject, useLayoutEffect, useState} from 'react'
import useResizeObserver from '../../hooks/useResizeObserver'

// the element's width inside its padding: measured before the first paint, then on every resize
const useContentWidth = (ref: RefObject<HTMLElement | null>) => {
  const [contentWidth, setContentWidth] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const {paddingLeft, paddingRight} = getComputedStyle(el)
    setContentWidth(el.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight))
  }, [ref])
  useResizeObserver((entries) => {
    const width = entries[0]?.contentRect.width
    if (width) setContentWidth(width)
  }, ref)
  return contentWidth
}

export default useContentWidth
