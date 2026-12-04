import {
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useLayoutEffect,
  useRef
} from 'react'
import {cn} from '../../ui/cn'
import {RETRO_TOPIC_LABEL} from '../../utils/constants'
import titleWrapClass from './titleWrapClass'

const MAX_TITLE_LENGTH = 200

const toTitle = (text: string | null) => (text ?? '').replace(/\s/g, ' ').slice(0, MAX_TITLE_LENGTH)

const getRemainingLength = (inputEl: HTMLElement) => {
  const textLength = inputEl.textContent?.length ?? 0
  const selectedLength = window.getSelection()?.toString().length ?? 0
  return Math.max(0, MAX_TITLE_LENGTH - textLength + selectedLength)
}

interface Props {
  className: string
  title: string
  onBlur: () => void
  onChange: (title: string) => void
  onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void
}

// Edits the title in place, because a textarea can't wrap its text around the votes
const ReflectionGroupTitleInput = (props: Props) => {
  const {className, title, onBlur, onChange, onKeyDown} = props
  const inputRef = useRef<HTMLDivElement>(null)

  // The browser owns the text while it's typed, so React can't move the cursor or interrupt an IME.
  // This replaces it only when the title changed some other way, e.g. a teammate renamed the group
  useLayoutEffect(() => {
    const inputEl = inputRef.current!
    if (toTitle(inputEl.textContent) === title) return
    inputEl.textContent = title
    const selection = window.getSelection()
    selection?.selectAllChildren(inputEl)
    selection?.collapseToEnd()
  }, [title])

  useLayoutEffect(() => {
    const inputEl = inputRef.current!
    inputEl.focus()
    window.getSelection()?.selectAllChildren(inputEl)
  }, [])

  // React's onBeforeInput isn't the native event, which is the one that can stop text going past the limit
  useEffect(() => {
    const inputEl = inputRef.current!
    const onBeforeInput = (e: InputEvent) => {
      if (e.data && e.data.length > getRemainingLength(inputEl)) e.preventDefault()
    }
    inputEl.addEventListener('beforeinput', onBeforeInput)
    return () => inputEl.removeEventListener('beforeinput', onBeforeInput)
  }, [])

  const onInput = (e: FormEvent<HTMLDivElement>) => {
    onChange(toTitle(e.currentTarget.textContent))
  }

  const onPaste = (e: ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault()
    const pastedText = toTitle(e.clipboardData.getData('text/plain'))
    const insertedText = pastedText.slice(0, getRemainingLength(e.currentTarget))
    // Unlike editing the DOM, this keeps the browser's undo history
    if (insertedText) document.execCommand('insertText', false, insertedText)
  }

  return (
    // Above the color marker, which would cut off the corner of the ring
    <div className={cn(className, '-mx-1 relative z-5')}>
      <div
        ref={inputRef}
        role='textbox'
        aria-label={RETRO_TOPIC_LABEL}
        contentEditable='plaintext-only'
        className={cn(
          titleWrapClass,
          'min-h-5 cursor-text select-text whitespace-pre-wrap rounded-sm px-1 outline-none ring-2 ring-accent'
        )}
        onBlur={onBlur}
        onClick={(e) => e.stopPropagation()}
        onInput={onInput}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
      />
      {!title && (
        // Not a pseudo-element: browsers leave a line break in an emptied field, which would push it down a line
        <span aria-hidden className='pointer-events-none absolute top-0 left-1 text-fg-muted'>
          {RETRO_TOPIC_LABEL}
        </span>
      )}
    </div>
  )
}

export default ReflectionGroupTitleInput
