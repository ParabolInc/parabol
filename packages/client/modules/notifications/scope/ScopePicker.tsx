import {useRef} from 'react'
import {Button} from '../../../ui/Button/Button'
import {cn} from '../../../ui/cn'
import focusOutlineClassName from '../../../ui/focusOutlineClassName'
import {Close, KeyboardArrowDown} from '../../../ui/icons'
import {Menu} from '../../../ui/Menu/Menu'
import {Tooltip} from '../../../ui/Tooltip/Tooltip'
import {TooltipContent} from '../../../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../../../ui/Tooltip/TooltipTrigger'
import type {ScopeKind, ScopeOption} from './ScopeFilterValue'
import ScopePickerMenu from './ScopePickerMenu'
import SCOPE_KIND_COPY from './scopeKindCopy'

interface Props {
  kind: ScopeKind
  options: readonly ScopeOption[]
  pickedId: string | null
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  onPick: (id: string | null) => void
}

const ScopePicker = ({kind, options, pickedId, isOpen, onOpenChange, onPick}: Props) => {
  const {Icon, allLabel, pickerPrefix, clearLabel} = SCOPE_KIND_COPY[kind]
  const triggerRef = useRef<HTMLButtonElement>(null)
  const pickedName = options.find(({id}) => id === pickedId)?.name ?? allLabel
  const onClear = () => {
    onPick(null)
    triggerRef.current?.focus()
  }
  return (
    <div className='mt-2 flex items-center gap-2'>
      <Menu
        open={isOpen}
        onOpenChange={onOpenChange}
        trigger={
          <Button
            ref={triggerRef}
            type='button'
            variant='outline'
            size='md'
            className={cn('min-w-0 flex-1 justify-start gap-2', focusOutlineClassName)}
          >
            <Icon className='size-[18px] text-fg-secondary' />
            <span className='sr-only'>{pickerPrefix}</span>
            <span className='min-w-0 flex-1 truncate text-left'>{pickedName}</span>
            <KeyboardArrowDown className='size-5 text-fg-secondary' />
          </Button>
        }
      >
        <ScopePickerMenu kind={kind} options={options} pickedId={pickedId} onPick={onPick} />
      </Menu>
      {pickedId !== null && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type='button'
              variant='outline'
              size='md'
              shape='icon'
              aria-label={clearLabel}
              onClick={onClear}
              className={focusOutlineClassName}
            >
              <Close className='size-[18px]' />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{clearLabel}</TooltipContent>
        </Tooltip>
      )}
    </div>
  )
}

export default ScopePicker
