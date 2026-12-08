import type {Ref} from 'react'
import {Button, type ButtonProps} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'

type Props = Omit<ButtonProps, 'variant' | 'size' | 'shape' | 'asChild' | 'className'> & {
  ref?: Ref<HTMLButtonElement>
}

const InboxTextButton = (props: Props) => (
  <Button
    type='button'
    variant='flat'
    size='sm'
    className={cn(
      'font-semibold text-accent-strong hover:text-fg-primary focus:text-fg-primary active:text-fg-primary aria-disabled:opacity-50',
      focusOutlineClassName
    )}
    {...props}
  />
)

export default InboxTextButton
