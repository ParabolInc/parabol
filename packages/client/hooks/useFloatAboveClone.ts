import {type RefObject, useLayoutEffect} from 'react'

const RING_ROOM = 2

const getClipAncestors = (el: HTMLElement) => {
  const ancestors: HTMLElement[] = []
  let parent = el.parentElement
  while (parent && parent !== document.body) {
    const {overflowX, overflowY} = getComputedStyle(parent)
    if (overflowX !== 'visible' || overflowY !== 'visible') ancestors.push(parent)
    parent = parent.parentElement
  }
  return ancestors
}

// A card's flying copy is above the whole board, so anything on the card it lands on is covered until it lands.
// While it flies, this shows a page-level copy of the element in its place, one layer above the flying copy.
// Following that layer keeps it under dialogs when a teammate's copy is, and its scroll areas still clip it
const useFloatAboveClone = (
  anchorRef: RefObject<HTMLElement | null>,
  landingReflectionId: string | undefined
) => {
  useLayoutEffect(() => {
    const anchor = anchorRef.current
    if (!landingReflectionId || !anchor) return
    const float = anchor.cloneNode(true) as HTMLElement
    Object.assign(float.style, {
      position: 'fixed',
      top: '0',
      left: '0',
      right: 'auto',
      bottom: 'auto',
      pointerEvents: 'none'
    })
    document.body.appendChild(float)
    const clipAncestors = getClipAncestors(anchor)
    let frameId = 0
    const follow = () => {
      // A teammate's copy is rendered by React, so it has no id that removeClone could take out from under it
      const clone =
        document.getElementById(`clone-${landingReflectionId}`) ??
        document.querySelector<HTMLElement>(`[data-remote-clone="${landingReflectionId}"]`)
      anchor.style.visibility = clone ? 'hidden' : ''
      float.style.visibility = clone ? '' : 'hidden'
      if (clone) {
        const rect = anchor.getBoundingClientRect()
        // Unclipped sides leave room for a ring drawn just outside the element
        let [top, right, bottom, left] = [-RING_ROOM, -RING_ROOM, -RING_ROOM, -RING_ROOM]
        clipAncestors.forEach((ancestor) => {
          const clip = ancestor.getBoundingClientRect()
          top = Math.max(top, clip.top - rect.top)
          right = Math.max(right, rect.right - clip.right)
          bottom = Math.max(bottom, rect.bottom - clip.bottom)
          left = Math.max(left, clip.left - rect.left)
        })
        // Copied every frame, so an animation in the element, like a rolling number, plays on the copy too
        float.replaceChildren(...Array.from(anchor.cloneNode(true).childNodes))
        float.style.transform = `translate(${rect.left}px,${rect.top}px)`
        float.style.clipPath = `inset(${top}px ${right}px ${bottom}px ${left}px)`
        float.style.opacity = getComputedStyle(anchor).opacity
        float.style.zIndex = String((parseInt(getComputedStyle(clone).zIndex) || 0) + 1)
      }
      frameId = requestAnimationFrame(follow)
    }
    follow()
    return () => {
      cancelAnimationFrame(frameId)
      float.remove()
      anchor.style.visibility = ''
    }
  }, [landingReflectionId])
}

export default useFloatAboveClone
