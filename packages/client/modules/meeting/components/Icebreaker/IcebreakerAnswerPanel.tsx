import {Button} from '../../../../ui/Button/Button'
import {Chat, Check, Close} from '../../../../ui/icons'
import IcebreakerNotesInput from './IcebreakerNotesInput'

interface Props {
  meetingId: string
  questionText: string
  answerStatus: string
  savedNotes: string
  onClose: () => void
}

const IcebreakerAnswerPanel = (props: Props) => {
  const {meetingId, questionText, answerStatus, savedNotes, onClose} = props
  return (
    <>
      <div aria-hidden className='fixed inset-0 z-20 bg-black/30 sm:hidden' onClick={onClose} />
      <aside
        aria-label='Your answer'
        className='fixed inset-x-0 bottom-0 z-30 flex max-h-[75vh] flex-col gap-4 overflow-y-auto rounded-t-lg border-hairline border-t bg-surface-card p-4 shadow-lg sm:static sm:max-h-none sm:w-80 sm:shrink-0 sm:rounded-none sm:border-t-0 sm:border-l sm:shadow-none'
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
            <span className='inline-flex items-center gap-1 rounded-full bg-fuscia-100 px-2 py-0.5 font-semibold text-grape-700'>
              <Chat className='text-xs' />
              Question
            </span>
            <span className='text-fg-muted'>Everyone answers this</span>
          </div>
          <p className='m-0 mt-2 font-semibold text-fg-primary text-sm'>{questionText}</p>
        </div>
        <p className='m-0 text-fg-secondary text-sm'>
          Nothing to get ready. You’ll answer out loud on your stage.
        </p>
        <IcebreakerNotesInput key={questionText} meetingId={meetingId} savedNotes={savedNotes} />
        <p className='m-0 mt-auto flex items-center gap-1 text-fg-secondary text-xs'>
          <Check className='text-jade-600 text-sm' />
          Ready when you are.
        </p>
      </aside>
    </>
  )
}

export default IcebreakerAnswerPanel
