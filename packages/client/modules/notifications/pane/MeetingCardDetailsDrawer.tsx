import {type ReactNode, useId, useState} from 'react'
import useBreakpoint from '../../../hooks/useBreakpoint'
import {Breakpoint} from '../../../types/constEnums'
import {cn} from '../../../ui/cn'
import focusOutlineClassName from '../../../ui/focusOutlineClassName'
import ExpandMore from '../../../ui/icons/ExpandMore'

interface Props {
  card: ReactNode
  summary: ReactNode
  children: ReactNode
}

const MeetingCardDetailsDrawer = ({card, summary, children}: Props) => {
  const drawerId = useId()
  const isTabletPlus = useBreakpoint(Breakpoint.FUZZY_TABLET)
  const [isOpen, setIsOpen] = useState(isTabletPlus)
  return (
    <div className='-m-3 flex fuzzy-tablet:w-86 w-[calc(100%+24px)] flex-col'>
      <div className='relative z-1'>{card}</div>
      <div className='-mt-5 relative mx-3 rounded-b-card border border-hairline border-t-0 bg-surface-card pt-2 shadow-[var(--shadow-card)]'>
        <div
          id={drawerId}
          inert={!isOpen}
          className={cn(
            'grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none',
            isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
          )}
        >
          <div className='min-h-0 overflow-hidden'>
            <div className='flex flex-col gap-3 px-4 pt-3 pb-4'>{children}</div>
          </div>
        </div>
        <button
          type='button'
          aria-expanded={isOpen}
          aria-controls={drawerId}
          onClick={() => setIsOpen(!isOpen)}
          className={cn(
            'flex h-10 w-full cursor-pointer items-center gap-2 rounded-b-card border-t px-4 text-left text-fg-primary text-sm hover:bg-surface-hover',
            isOpen ? 'border-hairline' : 'border-transparent',
            focusOutlineClassName,
            'focus-visible:-outline-offset-2'
          )}
        >
          <span className='min-w-0 flex-1 truncate'>{summary}</span>
          <span className='sr-only'>{isOpen ? 'Hide details' : 'Show details'}</span>
          <ExpandMore
            className={cn(
              'text-fg-secondary text-xl transition-transform motion-reduce:transition-none',
              isOpen && 'rotate-180'
            )}
          />
        </button>
      </div>
    </div>
  )
}

export default MeetingCardDetailsDrawer
