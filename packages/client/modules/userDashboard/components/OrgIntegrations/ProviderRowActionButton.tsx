import type {ReactNode} from 'react'
import {Button} from '../../../../ui/Button/Button'
import {cn} from '../../../../ui/cn'

interface Props {
  'aria-label'?: string
  children?: ReactNode
  className?: string
  disabled?: boolean
  onClick?: () => void
  waiting?: boolean
}

const ProviderRowActionButton = (props: Props) => {
  const {'aria-label': ariaLabel, children, className, disabled, onClick, waiting} = props
  return (
    <Button
      aria-label={ariaLabel}
      variant='outline'
      size='md'
      onClick={onClick}
      disabled={disabled || waiting}
      className={cn('w-full min-w-9 whitespace-nowrap', className)}
    >
      {children}
    </Button>
  )
}

export default ProviderRowActionButton
