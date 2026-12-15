import useCheckInAnswerDraft from './useCheckInAnswerDraft'

interface Props {
  meetingId: string
  savedNotes: string
}

const IcebreakerNotesInput = ({meetingId, savedNotes}: Props) => {
  const {draft, onChange, onBlur} = useCheckInAnswerDraft(meetingId, 'notes', savedNotes)
  return (
    <label className='flex flex-col gap-1 font-semibold text-fg-secondary text-xs'>
      Notes only you can see (optional)
      <textarea
        value={draft}
        maxLength={2000}
        rows={4}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        className='resize-none rounded-md border border-hairline-field bg-surface-input px-3 py-2 font-normal text-base text-fg-primary outline-hidden focus:border-accent sm:text-sm'
      />
    </label>
  )
}

export default IcebreakerNotesInput
