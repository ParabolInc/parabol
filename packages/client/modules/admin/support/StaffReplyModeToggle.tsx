import type {KeyboardEvent} from 'react'

export type StaffReplyMode = 'reply' | 'note'

interface Props {
  mode: StaffReplyMode
  onChange: (mode: StaffReplyMode) => void
  disabled?: boolean
}

const modeOptions: {mode: StaffReplyMode; label: string}[] = [
  {mode: 'reply', label: 'Reply'},
  {mode: 'note', label: 'Internal note'}
]

const tabClass =
  'inline-flex h-9 items-center border-transparent border-b-2 font-semibold text-[13px] text-fg-secondary leading-4 hover:text-fg-primary aria-selected:border-accent-active aria-selected:text-fg-primary disabled:opacity-50 disabled:hover:text-fg-secondary'

const StaffReplyModeToggle = ({mode: selectedMode, onChange, disabled = false}: Props) => {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const focusedMode = (e.target as HTMLElement).dataset.mode
    const nextMode = focusedMode === 'reply' ? 'note' : 'reply'
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-mode="${nextMode}"]`)?.focus()
  }
  return (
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
            disabled={disabled}
            onClick={() => onChange(mode)}
            className={tabClass}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}

export default StaffReplyModeToggle
