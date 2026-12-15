import {Edit as EditIcon, MoreVert as MoreVertIcon} from '~/ui/icons'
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
  <Menu
    trigger={
      <div className='flex items-center'>
        <Tooltip>
          <TooltipTrigger asChild>
            <button className='flex cursor-pointer items-center justify-center rounded-sm p-1 text-fg-secondary hover:bg-hairline-strong hover:text-fg-primary focus:bg-hairline-strong focus:outline-hidden active:bg-hairline-strong'>
              <MoreVertIcon className='size-5 opacity-0 transition-opacity group-hover:opacity-100' />
            </button>
          </TooltipTrigger>
          <TooltipContent side='bottom'>More options</TooltipContent>
        </Tooltip>
      </div>
    }
  >
    <MenuContent align='end' side='bottom' sideOffset={4}>
      <MenuItem onSelect={onRename}>
        <EditIcon className='mr-2 size-4 text-fg-secondary' />
        Rename
      </MenuItem>
    </MenuContent>
  </Menu>
)
