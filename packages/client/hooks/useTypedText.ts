import {useReducedMotion} from 'motion/react'
import {useEffect, useState} from 'react'

const ERASE_INTERVAL = 15
const TYPE_INTERVAL = 30

const getSharedPrefixLength = (shownChars: string[], targetChars: string[]) => {
  let sharedLength = 0
  while (
    sharedLength < shownChars.length &&
    sharedLength < targetChars.length &&
    shownChars[sharedLength] === targetChars[sharedLength]
  ) {
    sharedLength++
  }
  return sharedLength
}

interface Options {
  initialText?: string
  // Keeps the shown text as it is, e.g. while the next text is still being computed
  isHeld?: boolean
  // Shows the text as soon as it changes, e.g. while the viewer types it themselves
  isInstant?: boolean
}

// Moves the shown text to the target one keystroke at a time: backspacing to what the two share, then typing the rest
const useTypedText = (text: string, options: Options = {}) => {
  const {initialText = text, isHeld = false, isInstant = false} = options
  const isReducedMotion = useReducedMotion()
  const [typedText, setTypedText] = useState(initialText)
  if ((isInstant || isReducedMotion) && !isHeld && typedText !== text) {
    setTypedText(text)
  }

  useEffect(() => {
    if (isHeld || typedText === text) return
    const shownChars = Array.from(typedText)
    const targetChars = Array.from(text)
    const isErasing = shownChars.length > getSharedPrefixLength(shownChars, targetChars)
    const timer = window.setTimeout(
      () => {
        const nextChars = isErasing
          ? shownChars.slice(0, -1)
          : targetChars.slice(0, shownChars.length + 1)
        setTypedText(nextChars.join(''))
      },
      isErasing ? ERASE_INTERVAL : TYPE_INTERVAL
    )
    return () => window.clearTimeout(timer)
  }, [text, typedText, isHeld])

  return [typedText, setTypedText] as const
}

export default useTypedText
