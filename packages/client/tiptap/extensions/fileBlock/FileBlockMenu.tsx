import {Edit as EditIcon, MoreVert as MoreVertIcon} from '~/ui/icons'
import {Button} from '../../../ui/Button/Button'
import {Menu} from '../../../ui/Menu/Menu'
import {MenuContent} from '../../../ui/Menu/MenuContent'
import {MenuItem} from '../../../ui/Menu/MenuItem'
import {Tooltip} from '../../../ui/Tooltip/Tooltip'
import {TooltipContent} from '../../../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../../../ui/Tooltip/TooltipTrigger'

interface Props {
  onRename: () => void
}

export const FileBlockMenu = ({onRename}: Props) => (
  <Tooltip>
    <Menu
      trigger={
        <TooltipTrigger asChild>
          <Button
            shape='icon'
            aria-label='More options'
            className='p-1 text-fg-secondary opacity-0 transition-opacity hover:bg-surface-hover hover:text-fg-primary group-focus-within:opacity-100 group-hover:opacity-100 data-[state=open]:bg-surface-hover data-[state=open]:opacity-100'
          >
            <MoreVertIcon className='size-5' />
          </Button>
        </TooltipTrigger>
      }
    >
      <MenuContent align='end' side='bottom' sideOffset={4}>
        <MenuItem onSelect={onRename}>
          <EditIcon className='mr-2 size-4 text-fg-secondary' />
          Rename
        </MenuItem>
      </MenuContent>
    </Menu>
    <TooltipContent side='bottom'>More options</TooltipContent>
  </Tooltip>
)
