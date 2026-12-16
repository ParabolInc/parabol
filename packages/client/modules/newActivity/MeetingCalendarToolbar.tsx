import {Button} from '../../ui/Button/Button'
import {ArrowBack, ChevronRight} from '../../ui/icons'

interface Props {
  range: string
  onBack: () => void
  onPrevious: () => void
  onNext: () => void
  onToday: (() => void) | undefined
}

const iconButtonClassName =
  'flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-fg-secondary hover:bg-surface-hover'

const MeetingCalendarToolbar = ({range, onBack, onPrevious, onNext, onToday}: Props) => (
  <header className='flex h-14 shrink-0 items-center gap-2 border-hairline border-b px-4'>
    <Button
      variant='flat'
      size='md'
      onClick={onBack}
      aria-label='Start a meeting'
      className='shrink-0 gap-1.5 px-2 text-fg-secondary'
    >
      <ArrowBack className='text-[20px]' />
      <span className='hidden sm:inline'>Start a meeting</span>
    </Button>
    <h1 className='sr-only m-0 font-semibold text-lg sm:not-sr-only'>Calendar</h1>
    <span className='mx-2 hidden h-6 w-px bg-hairline sm:block' />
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
  </header>
)

export default MeetingCalendarToolbar
