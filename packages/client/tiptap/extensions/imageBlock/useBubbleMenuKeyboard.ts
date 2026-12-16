import type {Editor} from '@tiptap/react'
import {type KeyboardEvent, useEffect, useRef} from 'react'

const ARROW_STEPS: Record<string, number> = {ArrowLeft: -1, ArrowRight: 1}

const useBubbleMenuKeyboard = (editor: Editor, isEnabled: boolean) => {
  const menuRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!isEnabled) return
    const editorElement = editor.view.dom
    const focusMenu = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'F10' || !e.altKey) return
      e.preventDefault()
      menuRef.current?.querySelector<HTMLButtonElement>('button')?.focus({focusVisible: true})
    }
    editorElement.addEventListener('keydown', focusMenu)
    return () => editorElement.removeEventListener('keydown', focusMenu)
  }, [editor, isEnabled])
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!isEnabled) return
    if (e.key === 'Escape') {
      e.preventDefault()
      editor.commands.focus()
      return
    }
    const step = ARROW_STEPS[e.key]
    if (!step) return
    e.preventDefault()
    const buttons = Array.from(e.currentTarget.querySelectorAll('button'))
    const focusedIdx = buttons.findIndex((button) => button === document.activeElement)
    buttons.at((focusedIdx + step) % buttons.length)?.focus({focusVisible: true})
  }
  return {menuRef, onKeyDown}
}

export default useBubbleMenuKeyboard
