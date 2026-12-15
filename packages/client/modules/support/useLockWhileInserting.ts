import type {Editor} from '@tiptap/core'
import {useEffect, useRef, useState} from 'react'
import useEventCallback from '../../hooks/useEventCallback'

const useLockWhileInserting = (
  editor: Editor | null,
  onSendWaitingChange: ((isWaiting: boolean) => void) | undefined
) => {
  const [isLocked, setIsLocked] = useState(false)
  const isLockedRef = useRef(false)
  const setLocked = useEventCallback((nextIsLocked: boolean) => {
    isLockedRef.current = nextIsLocked
    setIsLocked(nextIsLocked)
    onSendWaitingChange?.(nextIsLocked)
  })
  useEffect(
    () => () => {
      if (isLockedRef.current) setLocked(false)
    },
    []
  )
  const lockUntil = (pendingInserts: Promise<unknown>, onInserted: () => void) => {
    if (!editor) return
    editor.setEditable(false)
    setLocked(true)
    const unlock = () => {
      if (!editor.isDestroyed) editor.setEditable(true)
      setLocked(false)
      onInserted()
    }
    pendingInserts.then(unlock, unlock)
  }
  return {isLocked, lockUntil}
}

export default useLockWhileInserting
