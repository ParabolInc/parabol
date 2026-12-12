import {forwardRef, type ReactNode, type Ref} from 'react'
import {cn} from '../../ui/cn'

interface Props {
  className?: string
  isActive?: boolean
  label?: ReactNode
  onClick: () => void
  onPointerEnter?: () => void
}

const Tab = forwardRef((props: Props, ref: Ref<HTMLButtonElement>) => {
  const {className, isActive, label, onClick, onPointerEnter} = props
  return (
    <button
      role='tab'
      aria-selected={!!isActive}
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
