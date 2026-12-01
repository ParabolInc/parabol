import type {ReactNode} from 'react'
import {cn} from '../../ui/cn'

interface Props {
  phoneLabel?: string
  children: ReactNode
}

const IdleMeetingCell = (props: Props) => {
  const {phoneLabel, children} = props
  return (
    <div
      role='cell'
      className={cn(
        'col-start-2 fuzzy-tablet:col-start-auto min-w-0 text-[13px] text-fg-primary leading-[18px]',
        phoneLabel && 'flex gap-2'
      )}
    >
      {phoneLabel && (
        <span
          aria-hidden
          className='fuzzy-tablet:hidden w-24 shrink-0 text-fg-secondary text-xs leading-[18px]'
        >
          {phoneLabel}
        </span>
      )}
      {children}
    </div>
  )
}

export default IdleMeetingCell
