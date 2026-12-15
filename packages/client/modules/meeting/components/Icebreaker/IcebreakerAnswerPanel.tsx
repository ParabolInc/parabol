import type {ReactNode} from 'react'
import {Button} from '../../../../ui/Button/Button'
import {Close} from '../../../../ui/icons'
import CheckInCardChip from './CheckInCardChip'
import type {CheckInCardKind} from './checkInCardKinds'

interface Props {
  kind: CheckInCardKind
  questionText: string
  answerStatus: string
  footer: ReactNode
  children: ReactNode
  onClose: () => void
}

const IcebreakerAnswerPanel = (props: Props) => {
  const {kind, questionText, answerStatus, footer, children, onClose} = props
  return (
    <>
      <div aria-hidden className='fixed inset-0 z-20 bg-black/30 sm:hidden' onClick={onClose} />
      <aside
        aria-label='Your answer'
        className='fixed inset-x-0 bottom-0 z-30 flex max-h-[80vh] flex-col gap-4 overflow-y-auto rounded-t-lg border-hairline border-t bg-surface-card p-4 shadow-lg sm:static sm:max-h-none sm:w-96 sm:shrink-0 sm:rounded-none sm:border-t-0 sm:border-l sm:shadow-none'
      >
        <div className='flex items-center justify-between'>
          <h2 className='m-0 font-semibold text-base text-fg-primary'>Your answer</h2>
          <Button
            variant='flat'
            shape='icon'
            size='sm'
            aria-label='Close your answer'
            onClick={onClose}
          >
            <Close className='text-lg' />
          </Button>
        </div>
        <span className='self-start rounded-full bg-sky-100 px-2 py-0.5 font-semibold text-sky-800 text-xs'>
          {answerStatus}
        </span>
        <div className='rounded-md border border-hairline p-3'>
          <div className='flex items-center justify-between gap-2 text-[11px]'>
            <CheckInCardChip kind={kind} />
            <span className='text-fg-muted'>Everyone answers this</span>
          </div>
          <p className='m-0 mt-2 font-semibold text-fg-primary text-sm'>{questionText}</p>
        </div>
        {children}
        <div className='mt-auto text-fg-secondary text-xs'>{footer}</div>
      </aside>
    </>
  )
}

export default IcebreakerAnswerPanel
