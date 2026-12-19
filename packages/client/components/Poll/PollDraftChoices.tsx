import {type KeyboardEvent, useEffect, useRef} from 'react'
import {Polls} from '../../types/constEnums'
import {cn} from '../../ui/cn'
import {Input} from '../../ui/Input/Input'
import Add from '../../ui/icons/Add'
import Close from '../../ui/icons/Close'

export const pollDraftFieldClassName =
  'h-9 rounded-md bg-surface-input px-2.5 text-base text-fg-primary placeholder:text-fg-muted focus:border-accent focus:ring-1 focus:ring-accent sm:text-sm'

interface Props {
  options: string[]
  allowMultiple: boolean
  onChange: (options: string[]) => void
}

const PollDraftChoices = (props: Props) => {
  const {options, allowMultiple, onChange} = props
  const listRef = useRef<HTMLDivElement>(null)
  const focusIndexRef = useRef<number | null>(null)
  const canAdd = options.length < Polls.MAX_OPTIONS
  const canRemove = options.length > Polls.MIN_OPTIONS
  useEffect(() => {
    const focusIndex = focusIndexRef.current
    if (focusIndex === null) return
    focusIndexRef.current = null
    listRef.current?.querySelectorAll('input')[focusIndex]?.focus()
  }, [options.length])
  const addChoice = () => {
    if (!canAdd) return
    focusIndexRef.current = options.length
    onChange([...options, ''])
  }
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
    e.preventDefault()
    if (index < options.length - 1) {
      listRef.current?.querySelectorAll('input')[index + 1]?.focus()
      return
    }
    addChoice()
  }
  return (
    <div ref={listRef} className='flex flex-col gap-2'>
      {options.map((option, index) => (
        <div key={index} className='flex items-center gap-1.5'>
          <span
            aria-hidden
            className={cn(
              'size-[18px] shrink-0 border-[1.5px] border-hairline-control bg-surface-input',
              allowMultiple ? 'rounded-sm' : 'rounded-full'
            )}
          />
          <Input
            aria-label={`Choice ${index + 1}`}
            placeholder={
              index < Polls.MIN_OPTIONS ? `Choice ${index + 1}` : `Choice ${index + 1} (optional)`
            }
            maxLength={Polls.MAX_OPTION_TITLE_LENGTH}
            value={option}
            onChange={(e) =>
              onChange(options.map((value, i) => (i === index ? e.target.value : value)))
            }
            onKeyDown={(e) => onKeyDown(e, index)}
            className={cn(pollDraftFieldClassName, 'min-w-0 flex-1')}
          />
          <button
            type='button'
            aria-label={`Remove choice ${index + 1}`}
            onClick={() => onChange(options.filter((_, i) => i !== index))}
            className={cn(
              'flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-fg-secondary hover:bg-surface-hover md:size-7',
              !canRemove && 'invisible'
            )}
          >
            <Close className='h-[18px] w-[18px]' />
          </button>
        </div>
      ))}
      {canAdd && (
        <button
          type='button'
          onClick={addChoice}
          className='inline-flex h-8 cursor-pointer items-center gap-1 self-start rounded-md pr-1.5 pl-5 font-semibold text-[13px] text-accent-strong hover:bg-surface-hover md:h-7'
        >
          <Add className='h-[18px] w-[18px]' />
          Add a choice
        </button>
      )}
    </div>
  )
}

export default PollDraftChoices
