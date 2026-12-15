import useCheckInAnswerDraft from './useCheckInAnswerDraft'

interface Props {
  meetingId: string
  savedLine: string
}

const IcebreakerLineInput = ({meetingId, savedLine}: Props) => {
  const {draft, onChange, onBlur} = useCheckInAnswerDraft(meetingId, 'text', savedLine)
  return (
    <label className='flex w-full max-w-[26rem] flex-col gap-1 text-fg-secondary text-xs'>
      A line for anyone without sound (optional)
      <input
        value={draft}
        maxLength={500}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        className='h-9 rounded-md border border-hairline-field bg-surface-input px-3 text-base text-fg-primary outline-hidden focus:border-accent sm:text-sm'
      />
    </label>
  )
}

export default IcebreakerLineInput
