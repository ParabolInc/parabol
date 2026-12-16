import type {ReactNode} from 'react'
import {Button} from '../../ui/Button/Button'
import {ChevronRight} from '../../ui/icons'

interface Props {
  // what the page hosting the calendar puts first, such as its way back
  leading: ReactNode
  range: string
  onPrevious: () => void
  onNext: () => void
  onToday: (() => void) | undefined
  trailing?: ReactNode
}

const iconButtonClassName =
  'flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-fg-secondary hover:bg-surface-hover'

const MeetingCalendarToolbar = (props: Props) => {
  const {leading, range, onPrevious, onNext, onToday, trailing} = props
  return (
    <header className='flex h-14 shrink-0 items-center gap-2 border-hairline border-b px-4'>
      {leading}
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
      <span className='min-w-0 truncate font-semibold text-sm'>{range}</span>
      {onToday && (
        <Button variant='outline' size='sm' onClick={onToday} className='ml-2 shrink-0'>
          Today
        </Button>
      )}
      {trailing && <div className='ml-auto flex shrink-0 items-center gap-2'>{trailing}</div>}
    </header>
  )
}

export default MeetingCalendarToolbar
