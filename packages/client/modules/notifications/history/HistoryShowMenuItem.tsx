import {useState} from 'react'
import {cn} from '../../../ui/cn'
import {MenuItemCheckbox} from '../../../ui/Menu/MenuItemCheckbox'
import {Tooltip} from '../../../ui/Tooltip/Tooltip'
import {TooltipContent} from '../../../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../../../ui/Tooltip/TooltipTrigger'

interface Props {
  label: string
  checked: boolean
  isLocked: boolean
  onToggle: () => void
  onEscape: () => void
}

const HistoryShowMenuItem = ({label, checked, isLocked, onToggle, onEscape}: Props) => {
  const [isReasonOpen, setIsReasonOpen] = useState(false)
  return (
    <Tooltip open={isLocked && isReasonOpen} onOpenChange={setIsReasonOpen}>
      <TooltipTrigger asChild>
        <MenuItemCheckbox
          checked={checked}
          aria-disabled={isLocked || undefined}
          onCheckedChange={isLocked ? undefined : onToggle}
          className={cn(isLocked && 'opacity-50 **:cursor-default')}
        >
          {label}
        </MenuItemCheckbox>
      </TooltipTrigger>
      <TooltipContent side='left' onEscapeKeyDown={onEscape}>
        Keep at least one on
      </TooltipContent>
    </Tooltip>
  )
}

export default HistoryShowMenuItem
