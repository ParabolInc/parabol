import {cn} from '../../../../ui/cn'
import useCheckInAnswerDraft from './useCheckInAnswerDraft'

type DraftField = Parameters<typeof useCheckInAnswerDraft>[1]

interface Props {
  meetingId: string
  field: DraftField
  label: string
  savedWords: string
  maxLength: number
  className?: string
  onDraftChange?: (words: string) => void
}

const IcebreakerLineInput = (props: Props) => {
  const {meetingId, field, label, savedWords, maxLength, className, onDraftChange} = props
  const {draft, onChange, onBlur} = useCheckInAnswerDraft(meetingId, field, savedWords)
  return (
    <label className={cn('flex w-full flex-col gap-1 text-fg-secondary text-xs', className)}>
      {label}
      <input
        value={draft}
        maxLength={maxLength}
        onChange={(e) => {
          onChange(e.target.value)
          onDraftChange?.(e.target.value)
        }}
        onBlur={onBlur}
        className='h-9 rounded-md border border-hairline-field bg-surface-input px-3 text-base text-fg-primary outline-hidden focus:border-accent sm:text-sm'
      />
    </label>
  )
}

export default IcebreakerLineInput
