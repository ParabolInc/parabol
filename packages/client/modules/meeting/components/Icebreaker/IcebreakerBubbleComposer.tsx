import {type KeyboardEvent, useEffect, useLayoutEffect, useRef} from 'react'
import Avatar from '../../../../components/Avatar/Avatar'
import {Button} from '../../../../ui/Button/Button'
import {ArrowUpward} from '../../../../ui/icons'
import IcebreakerSpeechBubble from './IcebreakerSpeechBubble'
import useCheckInWordsComposer from './useCheckInWordsComposer'

interface Props {
  meetingId: string
  savedWords: string
  picture: string
  preferredName: string
  placeholder: string
  maxLength: number
  /** said beside Edit once the words are sent */
  sentNote?: string
  /** a spectrum's words show on the person's pin, so the composer then shows only the note */
  showSentWords?: boolean
  autoFocus?: boolean
  onSent?: () => void
}

const IcebreakerBubbleComposer = (props: Props) => {
  const {meetingId, savedWords, picture, preferredName, placeholder, maxLength, sentNote} = props
  const {autoFocus} = props
  const {showSentWords = true, onSent} = props
  const composer = useCheckInWordsComposer(meetingId, savedWords, onSent)
  const {draft, setDraft, shownWords, isComposing, isEditing, canSend, send, edit, cancelEdit} =
    composer
  const textAreaRef = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const textArea = textAreaRef.current
    if (!textArea) return
    textArea.style.height = 'auto'
    textArea.style.height = `${textArea.scrollHeight}px`
  }, [draft, isComposing])
  useEffect(() => {
    const textArea = textAreaRef.current
    if (!textArea || !(autoFocus || isEditing)) return
    textArea.focus()
    textArea.setSelectionRange(textArea.value.length, textArea.value.length)
  }, [isComposing])
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape' && isEditing) cancelEdit()
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
    e.preventDefault()
    if (canSend) send()
  }
  if (!isComposing) {
    return (
      <div className='flex w-full flex-col gap-1'>
        {showSentWords && (
          <IcebreakerSpeechBubble
            picture={picture}
            preferredName={preferredName}
            words={shownWords}
          />
        )}
        <p className='m-0 flex items-center gap-1 pl-10 text-fg-muted text-xs'>
          {sentNote && `${sentNote} ·`}
          <Button variant='flat' size='sm' onClick={edit} className='h-6 px-1 text-accent'>
            Edit
          </Button>
        </p>
      </div>
    )
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (canSend) send()
      }}
      className='flex w-full items-end gap-2'
    >
      <Avatar picture={picture} alt={preferredName} className='h-8 w-8 shrink-0' />
      <div className='flex min-w-0 flex-1 items-end gap-2 rounded-[18px_18px_18px_6px] border border-hairline-field bg-surface-input py-1.5 pr-1.5 pl-3.5 focus-within:border-accent'>
        <textarea
          ref={textAreaRef}
          aria-label={placeholder}
          placeholder={placeholder}
          value={draft}
          rows={1}
          maxLength={maxLength}
          enterKeyHint='send'
          onChange={(e) => setDraft(e.target.value.replace(/\n/g, ' '))}
          onKeyDown={onKeyDown}
          className='block max-h-40 min-h-8 flex-1 resize-none border-0 bg-transparent p-0 py-1 text-base text-fg-primary leading-6 outline-hidden placeholder:text-fg-muted'
        />
        <Button
          type='submit'
          variant='secondary'
          shape='icon'
          aria-label='Send'
          disabled={!canSend}
          className='h-8 w-8 shrink-0 rounded-md p-0'
        >
          <ArrowUpward className='text-xl' />
        </Button>
      </div>
    </form>
  )
}

export default IcebreakerBubbleComposer
