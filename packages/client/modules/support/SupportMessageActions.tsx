import {type RefObject, useRef} from 'react'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'
import {Edit, MoreHoriz} from '../../ui/icons'
import {Menu} from '../../ui/Menu/Menu'
import {MenuContent} from '../../ui/Menu/MenuContent'
import {MENU_ITEM_ICON, MenuItem} from '../../ui/Menu/MenuItem'

interface Props {
  onEdit: () => void
  triggerRef: RefObject<HTMLButtonElement | null>
  className?: string
}

const SupportMessageActions = ({onEdit, triggerRef, className}: Props) => {
  const isEditChosenRef = useRef(false)
  const chooseEdit = () => {
    isEditChosenRef.current = true
    onEdit()
  }
  return (
    <Menu
      trigger={
        <Button
          ref={triggerRef}
          variant='flat'
          shape='icon'
          aria-label='Message actions'
          className={cn(
            focusOutlineClassName,
            'h-7 text-fg-secondary no-hover:opacity-100 opacity-0 focus-visible:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100',
            className
          )}
        >
          <MoreHoriz className='text-xl' />
        </Button>
      }
    >
      <MenuContent
        align='end'
        onCloseAutoFocus={(event) => {
          if (isEditChosenRef.current) event.preventDefault()
        }}
      >
        <MenuItem onSelect={chooseEdit}>
          <Edit className={MENU_ITEM_ICON} />
          Edit
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}

export default SupportMessageActions
