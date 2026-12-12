import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'
import {Edit, MoreHoriz} from '../../ui/icons'
import {Menu} from '../../ui/Menu/Menu'
import {MenuContent} from '../../ui/Menu/MenuContent'
import {MENU_ITEM_ICON, MenuItem} from '../../ui/Menu/MenuItem'

interface Props {
  onEdit: () => void
  className?: string
}

const SupportMessageActions = ({onEdit, className}: Props) => {
  return (
    <Menu
      trigger={
        <Button
          variant='flat'
          shape='icon'
          aria-label='Message actions'
          className={cn(
            focusOutlineClassName,
            'h-7 text-fg-secondary opacity-0 focus-visible:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100',
            className
          )}
        >
          <MoreHoriz className='text-xl' />
        </Button>
      }
    >
      <MenuContent align='end'>
        <MenuItem onSelect={onEdit}>
          <Edit className={MENU_ITEM_ICON} />
          Edit
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}

export default SupportMessageActions
