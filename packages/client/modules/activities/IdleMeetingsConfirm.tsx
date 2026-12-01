import {useEffect, useId, useRef} from 'react'
import {Button} from '../../ui/Button/Button'
import type {IdleConfirmCopy} from './getIdleConfirmCopy'

interface Props {
  confirmCopy: IdleConfirmCopy
  isRereading: boolean
  onCancel: () => void
  onConfirm: () => void
}

const focusOutlineClassName =
  'focus-visible:outline-2 focus-visible:outline-accent-strong focus-visible:outline-solid focus-visible:outline-offset-2'

const IdleMeetingsConfirm = (props: Props) => {
  const {confirmCopy, isRereading, onCancel, onConfirm} = props
  const {title, lines, yesLabel} = confirmCopy
  const titleId = useId()
  const linesId = useId()
  const cancelButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    cancelButtonRef.current?.focus()
  }, [])

  useEffect(() => {
    const cancelOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing) onCancel()
    }
    document.addEventListener('keydown', cancelOnEscape)
    return () => document.removeEventListener('keydown', cancelOnEscape)
  }, [onCancel])

  return (
    <div
      role='group'
      aria-labelledby={titleId}
      aria-describedby={linesId}
      onMouseDown={(event) => {
        if (event.detail > 1) event.preventDefault()
      }}
      className='flex min-w-0 flex-1 flex-wrap items-center gap-3'
    >
      <div className='flex min-w-0 flex-1 basis-64 flex-col gap-0.5 text-fg-primary'>
        <span id={titleId} className='font-semibold text-sm leading-5'>
          {title}
        </span>
        <span id={linesId} className='flex flex-col text-[13px] leading-[18px]'>
          {lines.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </span>
      </div>
      <div className='ml-auto flex gap-3'>
        <Button
          ref={cancelButtonRef}
          variant='outline'
          size='md'
          onClick={onCancel}
          className={focusOutlineClassName}
        >
          Cancel
        </Button>
        <Button
          variant='dialogPrimary'
          size='md'
          disabled={isRereading}
          onClick={(event) => {
            if (event.detail > 1) return
            onConfirm()
          }}
          className={focusOutlineClassName}
        >
          {yesLabel}
        </Button>
      </div>
    </div>
  )
}

export default IdleMeetingsConfirm
