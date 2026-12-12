import {Fragment, useState} from 'react'
import {Button} from '../../../ui/Button/Button'
import {cn} from '../../../ui/cn'
import focusOutlineClassName from '../../../ui/focusOutlineClassName'
import {KeyboardArrowDown} from '../../../ui/icons'
import {Menu} from '../../../ui/Menu/Menu'
import {MenuContent} from '../../../ui/Menu/MenuContent'
import {MenuSeparator} from '../../../ui/Menu/MenuSeparator'
import getHistoryShowLabel from './getHistoryShowLabel'
import HistoryShowMenuItem from './HistoryShowMenuItem'
import {HISTORY_SHOW_CHOICES_BY_KIND, type HistoryShowKind} from './historyShowChoices'
import useHistoryShow from './useHistoryShow'

interface Props {
  kind: HistoryShowKind
  scopeId: string
}

const HistoryShowMenu = ({kind, scopeId}: Props) => {
  const {values, toggle} = useHistoryShow(kind, scopeId)
  const [isOpen, setIsOpen] = useState(false)
  const isLastPick = values.length === 1
  return (
    <Menu
      open={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <Button
          type='button'
          variant='outline'
          size='md'
          className={cn(
            '@max-xl:w-full shrink-0 @max-xl:justify-between gap-2',
            focusOutlineClassName
          )}
        >
          <span className='truncate'>{getHistoryShowLabel(kind, values)}</span>
          <KeyboardArrowDown className='size-5 shrink-0 text-fg-secondary' />
        </Button>
      }
    >
      <MenuContent align='end' className='max-h-(--radix-dropdown-menu-content-available-height)'>
        {HISTORY_SHOW_CHOICES_BY_KIND[kind].map(({value, label}) => {
          const checked = values.includes(value)
          return (
            <Fragment key={value}>
              {kind === 'team' && value === 'notifications' && <MenuSeparator />}
              <HistoryShowMenuItem
                label={label}
                checked={checked}
                isLocked={checked && isLastPick}
                onToggle={() => toggle(value)}
                onEscape={() => setIsOpen(false)}
              />
            </Fragment>
          )
        })}
      </MenuContent>
    </Menu>
  )
}

export default HistoryShowMenu
