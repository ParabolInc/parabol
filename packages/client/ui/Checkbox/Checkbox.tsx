import * as CheckboxPrimitive from '@radix-ui/react-checkbox'
import {
  CheckBox as CheckBoxIcon,
  IndeterminateCheckBox as IndeterminateCheckBoxIcon
} from '~/ui/icons'
import {cn} from '../cn'
import {forwardRadix} from '../forwardRadix'

export const Checkbox = forwardRadix<typeof CheckboxPrimitive.Root>(
  ({className, checked, ...props}, ref) => {
    const MultiIcon = checked === 'indeterminate' ? IndeterminateCheckBoxIcon : CheckBoxIcon
    return (
      <CheckboxPrimitive.Root
        ref={ref}
        className={cn(
          'group flex size-4 cursor-pointer appearance-none items-center justify-center rounded-xs border-hairline-control bg-surface-input outline-none focus-visible:outline-2 focus-visible:outline-accent-strong focus-visible:outline-solid focus-visible:outline-offset-2 data-[state=unchecked]:border-2 data-[state=unchecked]:disabled:opacity-50',
          // a Tooltip/Popover trigger overwrites data-state, so the border can't ride on it alone
          checked === false && 'border-2 disabled:opacity-50',
          className
        )}
        checked={checked}
        {...props}
      >
        <CheckboxPrimitive.Indicator className='flex'>
          <MultiIcon className='w-5 fill-accent group-disabled:fill-fg-muted' />
        </CheckboxPrimitive.Indicator>
      </CheckboxPrimitive.Root>
    )
  }
)

Checkbox.displayName = CheckboxPrimitive.Root.displayName
