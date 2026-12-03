import {type RefObject, useLayoutEffect, useRef} from 'react'
import animateFromStart from '../components/RetroReflectPhase/animateFromStart'
import {BezierCurve, ElementWidth, Times} from '../types/constEnums'

interface Options {
  /** What the background grows out of: a closed group's box, or a stack */
  firstRef: RefObject<HTMLElement | null>
  /** The closed group or stack, which is hidden while it's open */
  hiddenRef: RefObject<HTMLElement | null>
  /** A group's background starts as its closed box. A stack has no box, so its background fades in */
  isGroup: boolean
}

type Part = 'fill' | 'corner' | 'line'
const getPart = (frame: HTMLElement, part: Part) =>
  frame.querySelector<HTMLElement>(`[data-flip="${part}"]`)

// Grows the open view's background out of what was clicked, and back. It moves and scales like the header and
// cards, so the GPU keeps them together even when the page is busy. The corner and the line under the title are
// separate, so the scaling doesn't squash them. The fill's corners are rounded against its scale, and its color blends
// from the closed title's
const useFlipBackground = (options: Options) => {
  const {firstRef, hiddenRef, isGroup} = options
  const isAnimatedRef = useRef(false)
  const frameRef = useRef<HTMLDivElement>(undefined)
  const setFrame = (frame: HTMLDivElement) => {
    frameRef.current = frame
  }

  const moveTo = (frame: HTMLElement, first: DOMRect, look: CSSStyleDeclaration | null) => {
    const panel = frame.offsetParent
    const fill = getPart(frame, 'fill')
    if (!panel || !fill) return
    const {left, top} = panel.getBoundingClientRect()
    const scaleX = first.width / frame.offsetWidth
    const scaleY = first.height / frame.offsetHeight
    frame.style.transform = `translate(${first.left - left}px,${first.top - top}px)`
    fill.style.transform = `scale(${scaleX},${scaleY})`
    const line = getPart(frame, 'line')
    if (line) line.style.transform = `scaleX(${scaleX})`
    if (!look) {
      fill.style.opacity = '0'
      return
    }
    const radius = parseFloat(look.borderTopLeftRadius)
    fill.style.borderRadius = `${radius / scaleX}px / ${radius / scaleY}px`
    fill.style.boxShadow = look.boxShadow
    fill.style.backgroundColor = look.backgroundColor
    const corner = getPart(frame, 'corner')
    if (corner) corner.style.borderTopLeftRadius = `${radius}px`
  }

  const setTransition = (frame: HTMLElement, duration: number) => {
    const parts = [
      frame,
      ...(['fill', 'corner', 'line'] as const).map((part) => getPart(frame, part))
    ]
    parts.forEach((el) => {
      if (el) el.style.transition = `all ${duration}ms ${BezierCurve.DECELERATE}`
    })
    return parts
  }

  useLayoutEffect(() => {
    const frame = frameRef.current
    const first = firstRef.current
    if (!frame || isAnimatedRef.current || !first) return
    isAnimatedRef.current = true
    const firstBBox = first.getBoundingClientRect()
    const look = isGroup ? getComputedStyle(first) : null
    if (hiddenRef.current) hiddenRef.current.style.opacity = '0'
    animateFromStart(
      frame,
      () => moveTo(frame, firstBBox, look),
      () => {
        setTransition(frame, Times.REFLECTION_DEAL_TOTAL_DURATION).forEach((el) => {
          if (!el) return
          el.style.transform = ''
          el.style.opacity = ''
          el.style.borderRadius = ''
          el.style.boxShadow = ''
          el.style.backgroundColor = ''
        })
      }
    )
  })

  const reverse = () => {
    const frame = frameRef.current
    if (!frame) return
    const first = firstRef.current
    if (!first || !frame.offsetParent) {
      // The closed group can be gone, like when its last card was taken out
      frame.style.transition = ''
      requestAnimationFrame(() => {
        frame.style.opacity = '0'
      })
    } else {
      setTransition(frame, Times.REFLECTION_COLLAPSE_DURATION)
      // The closed group gets its padding back as it closes, so its box ends up lower than it measures now
      const offsetTop = isGroup ? ElementWidth.REFLECTION_CARD_PADDING : 0
      const {left, top, width, height} = first.getBoundingClientRect()
      moveTo(
        frame,
        new DOMRect(left, top + offsetTop, width, height),
        isGroup ? getComputedStyle(first) : null
      )
    }
    setTimeout(() => {
      isAnimatedRef.current = false
      if (hiddenRef.current) hiddenRef.current.style.opacity = ''
    }, Times.REFLECTION_COLLAPSE_DURATION)
  }
  return [setFrame, reverse] as const
}

export default useFlipBackground
