import useAutoGrowTextArea from '../../../../hooks/useAutoGrowTextArea'
import {Button} from '../../../../ui/Button/Button'
import {ArrowUpward} from '../../../../ui/icons'
import useIcebreakerWordsDraft from './useIcebreakerWordsDraft'

interface Props {
  meetingId: string
  roundId: string
  savedWords: string
  placeholder: string
  maxLength: number
  onSent: () => void
}

const IcebreakerWordsField = ({
  meetingId,
  roundId,
  savedWords,
  placeholder,
  maxLength,
  onSent
}: Props) => {
  const {draft, changeDraft, send, sendOnEnter} = useIcebreakerWordsDraft(
    meetingId,
    roundId,
    savedWords,
    onSent
  )
  const textAreaRef = useAutoGrowTextArea(draft)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        send()
      }}
      className='flex items-end gap-2'
    >
      <textarea
        ref={textAreaRef}
        aria-label={placeholder}
        placeholder={placeholder}
        value={draft}
        rows={1}
        maxLength={maxLength}
        enterKeyHint='send'
        onChange={(e) => changeDraft(e.target.value)}
        onKeyDown={sendOnEnter}
        className='block max-h-40 min-h-10 min-w-0 flex-1 resize-none rounded-md border border-hairline-field bg-surface-input px-3 py-2 text-base text-fg-primary leading-6 outline-hidden placeholder:text-fg-muted focus:border-accent'
      />
      <Button
        type='submit'
        variant='secondary'
        shape='icon'
        aria-label='Send'
        className='h-10 w-10 shrink-0 rounded-md p-0'
      >
        <ArrowUpward className='text-xl' />
      </Button>
    </form>
  )
}

export default IcebreakerWordsField
