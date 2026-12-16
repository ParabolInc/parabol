import {type KeyboardEvent, type PointerEvent, useState} from 'react'

interface CardDrag {
  label: string
  fromIdx: number
  startX: number
  offsetX: number
}

// A card follows the pointer along the fan, between the first slot and the last numbered one;
// arrow keys on its handle move it a slot at a time
const useFanCardDrag = (
  slotWidth: number,
  lastMovableIdx: number,
  moveCard: (label: string, toIdx: number) => void
) => {
  const [drag, setDrag] = useState<CardDrag | null>(null)
  const draggedSlot = drag
    ? Math.min(lastMovableIdx, Math.max(0, drag.fromIdx + drag.offsetX / slotWidth))
    : null
  const dropIdx = draggedSlot === null ? null : Math.round(draggedSlot)
  const getHandleProps = (label: string, idx: number) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      setDrag({label, fromIdx: idx, startX: e.clientX, offsetX: 0})
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const {clientX} = e
      setDrag((current) =>
        current?.label === label ? {...current, offsetX: clientX - current.startX} : current
      )
    },
    onPointerUp: () => {
      if (drag?.label !== label) return
      if (dropIdx !== null && dropIdx !== drag.fromIdx) moveCard(label, dropIdx)
      setDrag(null)
    },
    onPointerCancel: () => setDrag(null),
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      const toIdx = e.key === 'ArrowLeft' ? idx - 1 : e.key === 'ArrowRight' ? idx + 1 : null
      if (toIdx === null || toIdx < 0 || toIdx > lastMovableIdx) return
      e.preventDefault()
      moveCard(label, toIdx)
      // moving the card can move its node, which drops focus
      const handle = e.currentTarget
      requestAnimationFrame(() => handle.focus())
    }
  })
  return {draggedLabel: drag?.label ?? null, draggedSlot, dropIdx, getHandleProps}
}

export default useFanCardDrag
