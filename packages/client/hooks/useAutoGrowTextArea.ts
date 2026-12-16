import {useLayoutEffect, useRef} from 'react'

// a one-line box that grows a line at a time as its words wrap
const useAutoGrowTextArea = (value: string) => {
  const textAreaRef = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const textArea = textAreaRef.current
    if (!textArea) return
    textArea.style.height = 'auto'
    textArea.style.height = `${textArea.scrollHeight}px`
  }, [value])
  return textAreaRef
}

export default useAutoGrowTextArea
