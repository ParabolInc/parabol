import {type ReactNode, useEffect, useRef} from 'react'
import useCreatePollMutation from '../../mutations/useCreatePollMutation'
import useDeletePollMutation from '../../mutations/useDeletePollMutation'
import {Polls} from '../../types/constEnums'
import {cn} from '../../ui/cn'
import {Input} from '../../ui/Input/Input'
import {SORT_STEP} from '../../utils/constants'
import getPollDraftChoices from '../../utils/polls/getPollDraftChoices'
import getPollDraftError, {type PollDraftValues} from '../../utils/polls/getPollDraftError'
import getPollDraftSummary from '../../utils/polls/getPollDraftSummary'
import PollDraftChoices, {pollDraftFieldClassName} from './PollDraftChoices'
import PollDraftEditNotice from './PollDraftEditNotice'
import PollDraftQuickStarts from './PollDraftQuickStarts'
import PollDraftStartButton from './PollDraftStartButton'
import PollSettingsMenu from './PollSettingsMenu'

interface Props {
  discussionId: string
  draft: PollDraftValues
  onChange: (draft: PollDraftValues) => void
  editedPollId?: string
  onClose: () => void
  suggestSlot: ReactNode
  canSuggest: boolean
  getMaxSortOrder: () => number
}

const PollDraft = (props: Props) => {
  const {discussionId, draft, onChange, editedPollId, onClose, suggestSlot, canSuggest} = props
  const {getMaxSortOrder} = props
  const [createPoll, submitting] = useCreatePollMutation()
  const [deletePoll] = useDeletePollMutation()
  const formRef = useRef<HTMLDivElement>(null)
  const questionRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    questionRef.current?.focus()
  }, [])
  const draftError = getPollDraftError(draft)
  const isDraftBlank = draft.options.every((option) => !option.trim())
  const hasBlankChoice = draft.options.some((option) => !option.trim())
  const start = () => {
    if (draftError || submitting) return
    const {title, options, allowMultiple, isAnonymous, hideResults} = draft
    const newPoll = {
      discussionId,
      threadSortOrder: getMaxSortOrder() + SORT_STEP,
      title: title.trim(),
      options: getPollDraftChoices(options).map((choice) => ({title: choice})),
      allowMultiple,
      isAnonymous,
      hideResults: !isAnonymous && hideResults
    }
    createPoll({
      variables: {newPoll},
      onCompleted: () => {
        if (editedPollId) deletePoll({variables: {pollId: editedPollId}})
        onClose()
      }
    })
  }
  const focusFirstChoice = () => {
    formRef.current?.querySelector<HTMLInputElement>('input[aria-label="Choice 1"]')?.focus()
  }
  return (
    <div
      ref={formRef}
      role='tabpanel'
      aria-label='Poll'
      className='flex max-h-[calc(100dvh-8rem)] flex-col gap-2 overflow-y-auto px-3 pt-2.5 pb-3 *:shrink-0'
    >
      {editedPollId && <PollDraftEditNotice isSubmitting={submitting} onCancel={onClose} />}
      <Input
        ref={questionRef}
        aria-label='Question'
        placeholder='Ask a question'
        maxLength={Polls.MAX_TITLE_LENGTH}
        value={draft.title}
        onChange={(e) => onChange({...draft, title: e.target.value})}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
          e.preventDefault()
          focusFirstChoice()
        }}
        className={cn(pollDraftFieldClassName, 'h-10 font-semibold sm:text-[15px]')}
      />
      <PollDraftChoices
        options={draft.options}
        allowMultiple={draft.allowMultiple}
        onChange={(options) => onChange({...draft, options})}
      />
      {(isDraftBlank || (hasBlankChoice && canSuggest && !!suggestSlot)) && (
        <PollDraftQuickStarts
          isDraftBlank={isDraftBlank}
          suggestSlot={suggestSlot}
          onPick={(options) => {
            onChange({...draft, options})
            questionRef.current?.focus()
          }}
        />
      )}
      <div className='flex items-center gap-2 border-hairline border-t pt-2'>
        <PollSettingsMenu draft={draft} onChange={onChange} />
        <span className='min-w-0 flex-1 text-fg-muted text-xs leading-4'>
          {getPollDraftSummary(draft)}
        </span>
        <PollDraftStartButton draftError={draftError} isSubmitting={submitting} onStart={start} />
      </div>
    </div>
  )
}

export default PollDraft
