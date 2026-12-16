import type {RefObject} from 'react'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'
import {Search} from '../../ui/icons'
import {Tooltip} from '../../ui/Tooltip/Tooltip'
import {TooltipContent} from '../../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../../ui/Tooltip/TooltipTrigger'

interface Props {
  isOpen: boolean
  isFiltered: boolean
  panelId: string
  toggleRef: RefObject<HTMLButtonElement | null>
  onToggle: () => void
}

const InboxFilterToggle = ({isOpen, isFiltered, panelId, toggleRef, onToggle}: Props) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <Button
        ref={toggleRef}
        type='button'
        variant='flat'
        shape='icon'
        aria-label='Search and filter the New tab'
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        onClick={onToggle}
        className={cn(
          'relative size-8 p-0 text-fg-secondary',
          focusOutlineClassName,
          isOpen &&
            'bg-surface-selected text-fg-selected hover:bg-surface-selected focus:bg-surface-selected active:bg-surface-selected'
        )}
      >
        <Search className='size-5' />
        {isFiltered && !isOpen && (
          <span
            aria-hidden
            className='pointer-events-none absolute top-1 right-1 size-2 rounded-full bg-accent-active ring-2 ring-surface-card'
          />
        )}
      </Button>
    </TooltipTrigger>
    <TooltipContent>Search and filter</TooltipContent>
  </Tooltip>
)

export default InboxFilterToggle
