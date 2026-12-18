import {useEffect} from 'react'
import useAutoGrowTextArea from '../../../../hooks/useAutoGrowTextArea'
import {Button} from '../../../../ui/Button/Button'
import {ArrowUpward, Close} from '../../../../ui/icons'
import IcebreakerGif from './IcebreakerGif'
import type {IcebreakerTurnGif} from './IcebreakerTurn'
import useIcebreakerWordsDraft from './useIcebreakerWordsDraft'

const MAX_CAPTION_LENGTH = 120

interface Props {
  meetingId: string
  roundId: string
  gif: IcebreakerTurnGif
  savedCaption: string
  autoFocus: boolean
  onRemove: () => void
  onSent: () => void
}

// the caption is written right in the polaroid's margin, and Send sits there too
const IcebreakerPolaroidComposer = (props: Props) => {
  const {meetingId, roundId, gif, savedCaption, autoFocus, onRemove, onSent} = props
  const {draft, changeDraft, send, sendOnEnter} = useIcebreakerWordsDraft(
    meetingId,
    roundId,
    savedCaption,
    onSent
  )
  const textAreaRef = useAutoGrowTextArea(draft)
  useEffect(() => {
    if (autoFocus) textAreaRef.current?.focus()
  }, [])
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        send()
      }}
      className='m-0 w-fit max-w-full self-center rounded-xs bg-white px-2.5 pt-2.5 pb-2 shadow-[0_3px_14px_rgba(45,45,57,0.2)]'
    >
      <div className='relative'>
        <IcebreakerGif gif={gif} alt='Your picture' size='panel' />
        <button
          type='button'
          aria-label='Remove this picture'
          onClick={onRemove}
          className='absolute top-1.5 right-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border-0 bg-slate-900/70 p-0 text-white hover:bg-slate-900/85'
        >
          <Close className='text-lg' />
        </button>
      </div>
      <div className='flex items-end gap-1.5 pt-2 [contain:inline-size]'>
        <textarea
          ref={textAreaRef}
          aria-label='Caption'
          placeholder='Add a caption'
          value={draft}
          rows={1}
          maxLength={MAX_CAPTION_LENGTH}
          enterKeyHint='send'
          onChange={(e) => changeDraft(e.target.value)}
          onKeyDown={sendOnEnter}
          className='block min-h-8 w-full min-w-0 flex-1 resize-none border-0 bg-transparent py-1 text-center text-base text-slate-800 leading-6 outline-hidden placeholder:text-slate-500'
        />
        <Button
          type='submit'
          variant='secondary'
          shape='icon'
          aria-label='Send'
          className='h-8 w-8 shrink-0 rounded-md p-0'
        >
          <ArrowUpward className='text-xl' />
        </Button>
      </div>
    </form>
  )
}

export default IcebreakerPolaroidComposer
