import {cn} from '../../../ui/cn'

export type StaffReplyMode = 'reply' | 'note'

interface Props {
  mode: StaffReplyMode
  onChange: (mode: StaffReplyMode) => void
}

const modeOptions: {mode: StaffReplyMode; label: string}[] = [
  {mode: 'reply', label: 'Reply'},
  {mode: 'note', label: 'Internal note'}
]

const StaffReplyModeToggle = ({mode: selectedMode, onChange}: Props) => {
  return (
    <div className='flex gap-4'>
      {modeOptions.map(({mode, label}) => {
        const isPressed = mode === selectedMode
        return (
          <button
            key={mode}
            type='button'
            aria-pressed={isPressed}
            onClick={() => onChange(mode)}
            className={cn(
              'cursor-pointer border-b-2 py-1 text-sm hover:text-fg-primary',
              isPressed
                ? 'border-accent font-semibold text-fg-primary'
                : 'border-transparent text-fg-secondary'
            )}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}

export default StaffReplyModeToggle
