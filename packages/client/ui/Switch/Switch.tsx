import type {ButtonHTMLAttributes} from 'react'
import {cn} from '../cn'
import focusOutlineClassName from '../focusOutlineClassName'

interface Props extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  isChecked: boolean
  onChange: (isChecked: boolean) => void
}

export const Switch = ({isChecked, onChange, className, ...buttonProps}: Props) => (
  <button
    type='button'
    role='switch'
    aria-checked={isChecked}
    onClick={() => onChange(!isChecked)}
    className={cn(
      'relative h-5 w-9 shrink-0 cursor-pointer rounded-full border-0 p-0 transition-colors disabled:cursor-default disabled:opacity-50',
      isChecked ? 'bg-surface-selected' : 'bg-slate-500 dark:bg-[#5f578e]',
      focusOutlineClassName,
      className
    )}
    {...buttonProps}
  >
    <span
      className={cn(
        'absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-sm transition-transform',
        isChecked && 'translate-x-4'
      )}
    />
  </button>
)
