import {type ReactNode, useRef} from 'react'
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
  shouldFocusFirstItem: boolean
  onOpenChange: (isOpen: boolean) => void
  onPick: (id: string | null) => void
  onQueryChange?: (query: string) => void
  searchMaxLength?: number
  aside?: ReactNode
}

const ScopePicker = (props: Props) => {
  const {
    kind,
    options,
    pickedId,
    isOpen,
    shouldFocusFirstItem,
    onOpenChange,
    onPick,
    onQueryChange,
    searchMaxLength,
    aside
  } = props
  const {Icon, allLabel, pickerPrefix, clearLabel} = SCOPE_KIND_COPY[kind]
  const triggerRef = useRef<HTMLButtonElement>(null)
  const pickedName = options.find(({id}) => id === pickedId)?.name ?? allLabel
  const onClear = () => {
    onPick(null)
    triggerRef.current?.focus()
  }
  return (
    <div className='@container mt-2 flex flex-wrap items-center gap-2'>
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
        <ScopePickerMenu
          kind={kind}
          options={options}
          pickedId={pickedId}
          shouldFocusFirstItem={shouldFocusFirstItem}
          onPick={onPick}
          onQueryChange={onQueryChange}
          searchMaxLength={searchMaxLength}
        />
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
              className={cn('p-0', focusOutlineClassName)}
            >
              <Close className='size-[18px]' />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{clearLabel}</TooltipContent>
        </Tooltip>
      )}
      {aside}
    </div>
  )
}

export default ScopePicker
