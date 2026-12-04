import {useReducedMotion} from 'motion/react'
import {type RefObject, useCallback, useEffect, useLayoutEffect, useRef} from 'react'

interface SlotTransition {
  animation: Animation
  isStartScheduled: boolean
  slot: HTMLElement
  targetHeight: number
}

// Animates a slot's height whenever its content resizes, starting from the height the viewer last saw.
// The slot element can change between renders, e.g. when another card moves to the front of a stack,
// so the last height lives here instead of on the element
const useSlotHeightTransition = (
  slotRef: RefObject<HTMLElement | null>,
  isEnabled: boolean,
  durationMs: number
) => {
  const isReducedMotion = useReducedMotion()
  const isEnabledRef = useRef(isEnabled)
  const lastHeightRef = useRef<number | null>(null)
  const transitionRef = useRef<SlotTransition | null>(null)
  const observerRef = useRef<ResizeObserver | null>(null)
  const observedRef = useRef<Element | null>(null)

  const update = useCallback(
    (isInCommit: boolean) => {
      const slot = slotRef.current
      const content = slot?.firstElementChild
      if (!slot || !(content instanceof HTMLElement)) return
      const targetHeight = content.offsetHeight
      const running = transitionRef.current
      if (running && running.slot === slot && running.targetHeight === targetHeight) return
      const shownHeight = running?.slot.isConnected
        ? running.slot.offsetHeight
        : lastHeightRef.current
      running?.animation.cancel()
      transitionRef.current = null
      lastHeightRef.current = targetHeight
      if (shownHeight === null || !isEnabledRef.current || Math.abs(shownHeight - targetHeight) < 1)
        return
      slot.style.overflow = 'hidden'
      const animation = slot.animate(
        [{height: `${shownHeight}px`}, {height: `${targetHeight}px`}],
        {
          duration: durationMs,
          easing: 'ease-in-out'
        }
      )
      // Hold the starting height until the motion animations from the same commit begin, see below
      if (isInCommit) animation.pause()
      const transition = {animation, isStartScheduled: !isInCommit, slot, targetHeight}
      transitionRef.current = transition
      const settle = () => {
        if (transitionRef.current === transition) transitionRef.current = null
        if (transitionRef.current?.slot !== slot) slot.style.overflow = ''
      }
      animation.addEventListener('finish', settle)
      animation.addEventListener('cancel', settle)
    },
    [slotRef, durationMs]
  )

  useLayoutEffect(() => {
    observerRef.current = new ResizeObserver(() => update(false))
    return () => {
      observerRef.current?.disconnect()
      observerRef.current = null
      observedRef.current = null
    }
  }, [update])

  useLayoutEffect(() => {
    isEnabledRef.current = isEnabled && !isReducedMotion
    const observer = observerRef.current
    const content = slotRef.current?.firstElementChild ?? null
    if (observer && content !== observedRef.current) {
      if (observedRef.current) observer.unobserve(observedRef.current)
      if (content) observer.observe(content)
      observedRef.current = content
    }
    // The slot may have changed in this commit, so set its starting height before anything paints
    update(true)
  })

  // Motion starts a commit's animations from its passive effects and measures for a frame before they
  // move, so a headline growing over a shrinking card only keeps the group's height steady if both start together
  useEffect(() => {
    const transition = transitionRef.current
    if (!transition || transition.isStartScheduled) return
    transition.isStartScheduled = true
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (transitionRef.current === transition) transition.animation.play()
      })
    })
  })
}

export default useSlotHeightTransition
