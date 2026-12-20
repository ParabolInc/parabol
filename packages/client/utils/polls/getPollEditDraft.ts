import type {PollDraftState} from '../../hooks/useDiscussionComposerTab'
import type {PollDraftValues} from './getPollDraftError'

const getPollEditDraft = (
  draft: PollDraftState | null,
  discussionId: string,
  editedPollId: string,
  values: PollDraftValues
): PollDraftState => {
  const currentDraft = draft?.discussionId === discussionId ? draft : null
  if (currentDraft?.editedPollId === editedPollId) return {...currentDraft, isOpen: true}
  const unsentValues = currentDraft?.editedPollId ? currentDraft.unsentValues : currentDraft?.values
  return {discussionId, values, isOpen: true, editedPollId, unsentValues}
}

export default getPollEditDraft
