import {type KeyboardEvent, useId, useState} from 'react'
import {Tooltip} from '../../../ui/Tooltip/Tooltip'
import {TooltipContent} from '../../../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../../../ui/Tooltip/TooltipTrigger'

export type StaffReplyMode = 'reply' | 'note'

interface Props {
  mode: StaffReplyMode
  onChange: (mode: StaffReplyMode) => void
  disabled?: boolean
  isLocked: boolean
}

const modeOptions: {mode: StaffReplyMode; label: string}[] = [
  {mode: 'reply', label: 'Reply'},
  {mode: 'note', label: 'Internal note'}
]

const LOCKED_REASON = 'Remove the attachments to switch. Notes and replies keep their files apart.'

const tabClass =
  'inline-flex h-9 items-center border-transparent border-b-2 font-semibold text-[13px] text-fg-secondary leading-4 hover:text-fg-primary aria-selected:border-accent-active aria-selected:text-fg-primary disabled:pointer-events-none disabled:opacity-50'

const StaffReplyModeToggle = (props: Props) => {
  const {mode: selectedMode, onChange, disabled = false, isLocked} = props
  const [isTooltipOpen, setIsTooltipOpen] = useState(false)
  const reasonId = useId()
  const describedBy = isLocked ? reasonId : undefined
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const focusedMode = (e.target as HTMLElement).dataset.mode
    const nextMode = focusedMode === 'reply' ? 'note' : 'reply'
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-mode="${nextMode}"]`)?.focus()
  }
  return (
    <>
      <Tooltip open={isLocked && isTooltipOpen} onOpenChange={setIsTooltipOpen}>
        <TooltipTrigger asChild>
          <div
            tabIndex={isLocked ? 0 : undefined}
            aria-describedby={describedBy}
            className='self-start rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-accent'
          >
            <div
              role='tablist'
              aria-label='Reply or internal note'
              aria-describedby={describedBy}
              onKeyDown={onKeyDown}
              className='flex gap-4'
            >
              {modeOptions.map(({mode, label}) => {
                const isSelected = mode === selectedMode
                return (
                  <button
                    key={mode}
                    type='button'
                    role='tab'
                    data-mode={mode}
                    aria-selected={isSelected}
                    tabIndex={isSelected ? 0 : -1}
                    disabled={disabled || isLocked}
                    onClick={() => onChange(mode)}
                    className={tabClass}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </div>
        </TooltipTrigger>
        <TooltipContent align='start' collisionPadding={16} className='max-w-64 whitespace-normal'>
          {LOCKED_REASON}
        </TooltipContent>
      </Tooltip>
      {isLocked && (
        <span id={reasonId} className='sr-only'>
          {LOCKED_REASON}
        </span>
      )}
    </>
  )
}

export default StaffReplyModeToggle
