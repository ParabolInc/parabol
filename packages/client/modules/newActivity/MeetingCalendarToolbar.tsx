import type {ReactNode} from 'react'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import {ChevronRight} from '../../ui/icons'

interface Props {
  // what the page hosting the calendar puts first, such as its title
  leading: ReactNode
  range: string
  onPrevious: () => void
  onNext: () => void
  onToday: (() => void) | undefined
  trailing?: ReactNode
  // where the calendar is a list of days, the range sits under the title and buttons grow to touch size
  isCompact: boolean
}

const MeetingCalendarToolbar = (props: Props) => {
  const {leading, range, onPrevious, onNext, onToday, trailing, isCompact} = props
  const iconButtonClassName = cn(
    'flex shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-fg-secondary hover:bg-surface-hover',
    isCompact ? 'size-11' : 'size-9'
  )
  return (
    <header
      className={cn(
        'flex h-14 shrink-0 items-center border-hairline border-b',
        isCompact ? 'gap-1 pr-2 pl-4' : 'gap-2 px-4'
      )}
    >
      {isCompact ? (
        <div className='flex min-w-0 flex-1 flex-col'>
          {leading}
          <span className='truncate text-fg-secondary text-xs'>{range}</span>
        </div>
      ) : (
        leading
      )}
      <button
        type='button'
        aria-label='Previous two weeks'
        onClick={onPrevious}
        className={iconButtonClassName}
      >
        <ChevronRight className='rotate-180 text-[20px]' />
      </button>
      <button
        type='button'
        aria-label='Next two weeks'
        onClick={onNext}
        className={iconButtonClassName}
      >
        <ChevronRight className='text-[20px]' />
      </button>
      {!isCompact && <span className='min-w-0 truncate font-semibold text-sm'>{range}</span>}
      {onToday && (
        <Button
          variant='outline'
          size='sm'
          onClick={onToday}
          className={cn('shrink-0', isCompact ? 'h-11' : 'ml-2')}
        >
          Today
        </Button>
      )}
      {trailing && (
        <div className={cn('flex shrink-0 items-center gap-2', !isCompact && 'ml-auto')}>
          {trailing}
        </div>
      )}
    </header>
  )
}

export default MeetingCalendarToolbar
