import {type KeyboardEvent, useState} from 'react'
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

const tabClass =
  'inline-flex h-9 items-center border-transparent border-b-2 font-semibold text-[13px] text-fg-secondary leading-4 hover:text-fg-primary aria-selected:border-accent-active aria-selected:text-fg-primary disabled:pointer-events-none disabled:opacity-50'

const StaffReplyModeToggle = (props: Props) => {
  const {mode: selectedMode, onChange, disabled = false, isLocked} = props
  const [isTooltipOpen, setIsTooltipOpen] = useState(false)
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const focusedMode = (e.target as HTMLElement).dataset.mode
    const nextMode = focusedMode === 'reply' ? 'note' : 'reply'
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-mode="${nextMode}"]`)?.focus()
  }
  return (
    <Tooltip open={isLocked && isTooltipOpen} onOpenChange={setIsTooltipOpen}>
      <TooltipTrigger asChild>
        <div className='self-start'>
          <div
            role='tablist'
            aria-label='Reply or internal note'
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
      <TooltipContent>
        Remove the attachments to switch. Notes and replies keep their files apart.
      </TooltipContent>
    </Tooltip>
  )
}

export default StaffReplyModeToggle
