import {forwardRef, type ReactNode, type Ref} from 'react'
import {cn} from '../../ui/cn'

interface Props {
  className?: string
  isActive?: boolean
  label?: ReactNode
  onClick: () => void
  onPointerEnter?: () => void
  role?: 'tab'
}

const Tab = forwardRef((props: Props, ref: Ref<HTMLButtonElement>) => {
  const {className, isActive, label, onClick, onPointerEnter, role} = props
  const isTab = role === 'tab'
  return (
    <button
      role={role}
      aria-selected={isTab ? !!isActive : undefined}
      tabIndex={isTab && !isActive ? -1 : undefined}
      className={cn(
        'flex cursor-default select-none appearance-none items-center justify-center border-0 bg-inherit px-4 py-3 text-fg-secondary text-sm leading-5 outline-0',
        !isActive && 'cursor-pointer',
        className
      )}
      onClick={onClick}
      onPointerEnter={onPointerEnter}
      ref={ref}
    >
      <div className='font-semibold'>{label}</div>
    </button>
  )
})

export default Tab
