import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'
import pickedRowClassName from '../../ui/pickedRowClassName'

const getNotificationRowLinkClassName = (isSelected: boolean) =>
  cn(
    'relative flex w-full items-start gap-3 border-hairline border-b p-3 text-left text-fg-primary hover:text-fg-primary focus:text-fg-primary',
    focusOutlineClassName,
    'focus-visible:-outline-offset-2',
    isSelected ? pickedRowClassName : 'hover:bg-surface-hover'
  )

export default getNotificationRowLinkClassName
