import {useRef} from 'react'
import animateFromStart from '../components/RetroReflectPhase/animateFromStart'
import {BezierCurve, ElementWidth, ReflectionStackPerspective, Times} from '../types/constEnums'
import type {RefCallbackInstance} from '../types/generics'

const getScaleX = (i: number) => {
  if (i === 0) return 1
  const multiple = i === 1 ? 2 : 4
  return (
    (ElementWidth.REFLECTION_CARD - ReflectionStackPerspective.X * multiple) /
    ElementWidth.REFLECTION_CARD
  )
}

const peekOf = (i: number) => (i < 3 ? ReflectionStackPerspective.Y : 0)

// Room the clip leaves around a card for its shadow and its delete button
const CLIP_MARGIN = 20
const UNCLIPPED = `inset(-${CLIP_MARGIN}px)`

// Each card sits with its bottom just below the one in front of it, as in the closed stack. Any part of a card
// above the top card's top edge is clipped, since a taller card would otherwise stick out over the title
const getStackedStyles = (items: RefCallbackInstance[]) => {
  const [front] = items
  const frontCardTop = front ? front.offsetTop + parseFloat(getComputedStyle(front).paddingTop) : 0
  let cardSpacing = 0
  return items.map((item, i) => {
    if (!item) return null
    if (i > 0) cardSpacing += item.getBoundingClientRect().height - peekOf(i)
    const hiddenTop = Math.max(0, frontCardTop - (item.offsetTop - cardSpacing))
    return {
      transform: `translateY(${-cardSpacing}px)scaleX(${getScaleX(i)})`,
      clipPath: i === 0 ? '' : `inset(${hiddenTop}px -${CLIP_MARGIN}px -${CLIP_MARGIN}px)`
    }
  })
}

const applyStyles = (items: RefCallbackInstance[], styles: ReturnType<typeof getStackedStyles>) => {
  items.forEach((item, i) => {
    const itemStyles = styles[i]
    if (!item || !itemStyles) return
    item.style.transform = itemStyles.transform
    item.style.clipPath = itemStyles.clipPath
  })
}

const useFlipDeal = (count: number) => {
  const isAnimatingRef = useRef(false)
  const lastListItemsRef = useRef([] as RefCallbackInstance[])
  const ref = (idx: number) => (c: RefCallbackInstance) => {
    lastListItemsRef.current[idx] = c
    if (isAnimatingRef.current || !c) return
    if (idx === count - 1) {
      isAnimatingRef.current = true
      const variableDelay = Math.max(
        Times.REFLECTION_DEAL_CARD_MIN_DELAY,
        (Times.REFLECTION_DEAL_TOTAL_DURATION -
          Times.REFLECTION_DEAL_CARD_DURATION -
          Times.REFLECTION_DEAL_CARD_INIT_DELAY) /
          (count - 1)
      )
      const items = lastListItemsRef.current.slice(0, count)
      const stackItems = () => applyStyles(items, getStackedStyles(items))
      animateFromStart(c, stackItems, () => {
        items.forEach((item, i) => {
          if (!item) return
          const delay = Times.REFLECTION_DEAL_CARD_INIT_DELAY + variableDelay * (count - i - 1)
          const timing = `${Times.REFLECTION_DEAL_CARD_DURATION}ms ${delay}ms ${BezierCurve.STANDARD_CURVE}`
          item.style.transition = `transform ${timing}, clip-path ${timing}`
          item.style.transform = ''
          if (i > 0) item.style.clipPath = UNCLIPPED
        })
      })
    }
  }
  const reverse = (count: number) => {
    const items = lastListItemsRef.current.slice(0, count)
    const stacked = getStackedStyles(items)
    const timing = `${Times.REFLECTION_DEAL_CARD_DURATION}ms ${BezierCurve.STANDARD_CURVE}`
    items.forEach((item) => {
      if (item) item.style.transition = `transform ${timing}, clip-path ${timing}`
    })
    requestAnimationFrame(() => applyStyles(items, stacked))
    isAnimatingRef.current = false
  }
  return [ref, reverse] as [typeof ref, typeof reverse]
}

export default useFlipDeal
