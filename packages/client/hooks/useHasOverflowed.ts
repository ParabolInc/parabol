import {type RefObject, useLayoutEffect, useState} from 'react'

// Stays true once the editor's text has overflowed, so a layout that depends on it can't flip back and forth
const useHasOverflowed = (scrollRef: RefObject<HTMLElement | null>, isEnabled: boolean) => {
  const [hasOverflowed, setHasOverflowed] = useState(false)
  useLayoutEffect(() => {
    const scrollEl = scrollRef.current
    const contentEl = scrollEl?.querySelector('.ProseMirror')
    if (!isEnabled || hasOverflowed || !scrollEl || !contentEl) return
    const check = () => {
      if (scrollEl.scrollHeight > scrollEl.clientHeight) setHasOverflowed(true)
    }
    check()
    // Fonts and images can load after the first check
    const observer = new ResizeObserver(check)
    observer.observe(contentEl)
    return () => observer.disconnect()
  }, [isEnabled, hasOverflowed])
  return hasOverflowed
}

export default useHasOverflowed
