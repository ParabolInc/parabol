import {cn} from '../../../../ui/cn'
import useCheckInAnswerDraft from './useCheckInAnswerDraft'

const MAX_CAPTION_LENGTH = 500

interface Props {
  meetingId: string
  savedCaption: string
  isOnStage?: boolean
}

// the words under a picture, written right where they'll be read
const IcebreakerCaptionInput = ({meetingId, savedCaption, isOnStage}: Props) => {
  const {draft, onChange, onBlur} = useCheckInAnswerDraft(meetingId, 'text', savedCaption)
  return (
    <input
      aria-label='Caption'
      placeholder='Add your own caption'
      value={draft}
      maxLength={MAX_CAPTION_LENGTH}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      className={cn(
        'w-full rounded-md border border-transparent bg-transparent px-2 py-1 text-base text-fg-primary outline-hidden placeholder:text-fg-muted hover:border-hairline-field focus:border-accent',
        isOnStage ? 'text-center sm:text-lg' : 'sm:text-sm'
      )}
    />
  )
}

export default IcebreakerCaptionInput
