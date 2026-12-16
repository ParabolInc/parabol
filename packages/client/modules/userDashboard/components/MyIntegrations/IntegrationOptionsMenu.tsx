import {MoreVert} from '~/ui/icons'
import {Button} from '../../../../ui/Button/Button'
import {Menu} from '../../../../ui/Menu/Menu'
import {MenuContent} from '../../../../ui/Menu/MenuContent'
import {MenuItem} from '../../../../ui/Menu/MenuItem'

export interface IntegrationOption {
  label: string
  onSelect: () => void
}

interface Props {
  ariaLabel: string
  options: readonly IntegrationOption[]
}

const IntegrationOptionsMenu = ({ariaLabel, options}: Props) => {
  if (options.length === 0) return null
  return (
    <Menu
      trigger={
        <Button
          variant='flat'
          shape='icon'
          aria-label={ariaLabel}
          className='size-8 text-fg-secondary data-[state=open]:bg-surface-hover'
        >
          <MoreVert className='text-[20px]' />
        </Button>
      }
    >
      <MenuContent align='end' sideOffset={4}>
        {options.map(({label, onSelect}) => (
          <MenuItem key={label} onSelect={onSelect}>
            {label}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  )
}

export default IntegrationOptionsMenu
