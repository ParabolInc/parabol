import {Button} from '~/ui/Button/Button'
import {Menu} from '~/ui/Menu/Menu'
import {MenuContent} from '~/ui/Menu/MenuContent'
import {MenuItem} from '~/ui/Menu/MenuItem'

interface Props {
  choices: readonly {id: string; title: string}[]
  isCreating: boolean
  onPick: (title: string) => void
}

const PollMakeTaskMenu = ({choices, isCreating, onPick}: Props) => (
  <Menu
    trigger={
      <Button variant='outline' size='sm' className='ml-auto h-8 md:h-7' disabled={isCreating}>
        Make a task
      </Button>
    }
  >
    <MenuContent align='end' aria-label='Make a task' className='max-w-[280px]'>
      {choices.map(({id, title}) => (
        <MenuItem
          key={id}
          className='wrap-anywhere min-h-8 md:min-h-7'
          onSelect={() => onPick(title)}
        >
          {title}
        </MenuItem>
      ))}
    </MenuContent>
  </Menu>
)

export default PollMakeTaskMenu
