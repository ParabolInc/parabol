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
  'flex size-9 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-fg-secondary hover:bg-surface-hover'

const MeetingCalendarToolbar = ({range, onBack, onPrevious, onNext, onToday}: Props) => (
  <header className='flex h-14 shrink-0 items-center gap-2 border-hairline border-b px-4'>
    <button
      type='button'
      aria-label='Back to Start a meeting'
      onClick={onBack}
      className={iconButtonClassName}
    >
      <ArrowBack className='text-[20px]' />
    </button>
    <h1 className='m-0 mr-4 font-semibold text-lg'>Calendar</h1>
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
    <span className='font-semibold text-sm'>{range}</span>
    {onToday && (
      <Button variant='outline' size='sm' onClick={onToday} className='ml-2'>
        Today
      </Button>
    )}
  </header>
)

export default MeetingCalendarToolbar
