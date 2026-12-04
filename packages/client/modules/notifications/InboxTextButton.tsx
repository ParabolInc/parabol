import {Button, type ButtonProps} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'

type Props = Omit<ButtonProps, 'variant' | 'size' | 'className'>

const InboxTextButton = (props: Props) => (
  <Button
    type='button'
    variant='flat'
    size='sm'
    className={cn('font-semibold text-accent-strong', focusOutlineClassName)}
    {...props}
  />
)

export default InboxTextButton
