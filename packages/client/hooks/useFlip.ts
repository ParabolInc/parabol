import {type RefObject, useLayoutEffect, useRef} from 'react'
import animateFromStart from '../components/RetroReflectPhase/animateFromStart'
import type {Point} from '../types/animations'
import {BezierCurve, ElementWidth, Times} from '../types/constEnums'

interface Options<T> {
  isGroup?: boolean
  firstRef?: RefObject<T | null>
  offsetLeft?: number
  offsetTop?: number
}

const getTranslate = <T extends HTMLElement = HTMLDivElement>(
  first: Point,
  parent: Point,
  lastEl: T,
  offsetLeft = 0,
  offsetTop = 0
) => {
  const translateX = first.left - parent.left - lastEl.offsetLeft - offsetLeft
  const translateY = first.top - parent.top - lastEl.offsetTop - offsetTop
  return {translateX, translateY}
}

const useFlip = <T extends HTMLElement = HTMLDivElement>(options: Options<T>) => {
  const {firstRef, offsetLeft = 0, offsetTop = 0, isGroup} = options
  const isAnimatedRef = useRef(false)
  const instanceRef = useRef<T>(undefined)
  const lastRefCb = (instance: T) => {
    instanceRef.current = instance
  }
  // A ref callback would be too early: the header's runs before the cards below it have any text,
  // and as they fill in, the centered view grows and moves the header away from where it was measured
  useLayoutEffect(() => {
    const instance = instanceRef.current
    if (!instance || isAnimatedRef.current || !firstRef || !firstRef.current) {
      return
    }
    const firstBBox = firstRef.current.getBoundingClientRect()
    const {style} = instance
    isAnimatedRef.current = true
    style.overflow = 'hidden'
    const moveToStart = () => {
      const {offsetParent} = instance
      if (!offsetParent) return
      const {translateX, translateY} = getTranslate(
        firstBBox,
        offsetParent.getBoundingClientRect(),
        instance,
        offsetLeft,
        offsetTop
      )
      style.transform = `translate(${translateX}px,${translateY}px)`
    }
    animateFromStart(instance, moveToStart, () => {
      style.opacity = ''
      style.transform = ''
      style.transition = `all ${Times.REFLECTION_DEAL_TOTAL_DURATION}ms ${BezierCurve.DECELERATE}`
      style.overflow = ''
    })
  })

  const reverse = () => {
    if (!firstRef) return
    const {current: instance} = instanceRef
    if (!instance) return
    const {style, offsetParent} = instance
    const reset = () => {
      isAnimatedRef.current = false
      style.overflow = ''
    }
    style.transition = `all ${Times.REFLECTION_COLLAPSE_DURATION}ms ${BezierCurve.DECELERATE}`
    if (!firstRef.current || !offsetParent) {
      // when only 1 card remainsin the expanded stack, the header may be null
      instance.style.transition = ''
      requestAnimationFrame(() => {
        instance.style.opacity = '0'
      })
    } else {
      const firstBBox = firstRef.current.getBoundingClientRect()
      const parentBBox = offsetParent.getBoundingClientRect()
      const groupOffset = isGroup ? ElementWidth.REFLECTION_CARD_PADDING : 0
      const {translateX, translateY} = getTranslate(
        firstBBox,
        parentBBox,
        instance,
        offsetLeft,
        offsetTop - groupOffset
      )
      style.transform = `translate(${translateX}px,${translateY}px)`
      style.transformOrigin = '0 0'
      style.overflow = 'hidden'
    }
    setTimeout(reset, Times.REFLECTION_COLLAPSE_DURATION)
  }
  return [lastRefCb, reverse] as [(c: T) => void, () => void]
}

export default useFlip
