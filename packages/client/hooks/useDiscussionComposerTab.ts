import {type Dispatch, type SetStateAction, useEffect, useRef} from 'react'
import type {DiscussionComposerTab} from '../components/DiscussionComposerTabs'
import emptyPollDraft from '../utils/polls/emptyPollDraft'
import type {PollDraftValues} from '../utils/polls/getPollDraftError'
import mergePollSuggestion, {type PollSuggestion} from '../utils/polls/mergePollSuggestion'

export interface TaskDraft {
  discussionId: string
  isOpen: boolean
}

export interface PollDraftState {
  discussionId: string
  values: PollDraftValues
  isOpen: boolean
}

interface Options {
  discussionId: string
  isPollShown: boolean
  taskDraft: TaskDraft | null | undefined
  setTaskDraft: Dispatch<SetStateAction<TaskDraft | null>> | undefined
  pollDraft: PollDraftState | null | undefined
  setPollDraft: Dispatch<SetStateAction<PollDraftState | null>> | undefined
  openPollDraft: ((draft: PollDraftValues) => void) | undefined
  focusComment: () => void
}

const useDiscussionComposerTab = (options: Options) => {
  const {discussionId, isPollShown, taskDraft, setTaskDraft, pollDraft, setPollDraft} = options
  const {openPollDraft, focusComment} = options
  const latestPollDraftRef = useRef(pollDraft)
  useEffect(() => {
    latestPollDraftRef.current = pollDraft
  })
  const hasTaskDraft = taskDraft?.discussionId === discussionId
  const pollDraftValues =
    isPollShown && pollDraft?.discussionId === discussionId ? pollDraft.values : null
  const activeTab: DiscussionComposerTab =
    hasTaskDraft && taskDraft.isOpen
      ? 'task'
      : pollDraftValues && pollDraft?.isOpen
        ? 'poll'
        : 'comment'
  const closeTaskDraft = () => {
    setTaskDraft?.(null)
    focusComment()
  }
  const closePollDraft = () => {
    if (latestPollDraftRef.current?.discussionId !== discussionId) return
    setPollDraft?.((draft) => (draft?.discussionId === discussionId ? null : draft))
    focusComment()
  }
  const changeTab = (tab: DiscussionComposerTab) => {
    if (tab === 'task') {
      setPollDraft?.((draft) => draft && {...draft, isOpen: false})
      setTaskDraft?.({discussionId, isOpen: true})
      return
    }
    if (tab === 'poll') {
      openPollDraft?.(pollDraftValues ?? emptyPollDraft)
      return
    }
    setTaskDraft?.((draft) => draft && {...draft, isOpen: false})
    setPollDraft?.((draft) => draft && {...draft, isOpen: false})
    focusComment()
  }
  const changePollDraft = (values: PollDraftValues) => {
    setPollDraft?.({discussionId, values, isOpen: true})
  }
  const suggestPollDraft = (suggestion: PollSuggestion) => {
    setPollDraft?.((draft) =>
      draft?.discussionId === discussionId
        ? {...draft, values: mergePollSuggestion(draft.values, suggestion)}
        : draft
    )
  }
  return {
    activeTab,
    hasTaskDraft,
    pollDraftValues,
    changeTab,
    closeTaskDraft,
    closePollDraft,
    changePollDraft,
    suggestPollDraft
  }
}

export default useDiscussionComposerTab
