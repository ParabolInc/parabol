export interface PollCardState {
  isAuthor: boolean
  isFacilitator: boolean
  hasVotes: boolean
  hasReplies: boolean
  isClosed: boolean
  isMeetingEnded: boolean
  canOpenDraft: boolean
}

export interface PollCardActions {
  canEdit: boolean
  canClose: boolean
  canDelete: boolean
}

const getPollCardActions = (state: PollCardState): PollCardActions => {
  const {isAuthor, isFacilitator, hasVotes, hasReplies, isClosed, isMeetingEnded} = state
  const canManage = isAuthor || isFacilitator
  const isOpen = !isClosed && !isMeetingEnded
  return {
    canEdit: isAuthor && isOpen && !hasVotes && !hasReplies && state.canOpenDraft,
    canClose: canManage && isOpen,
    canDelete: canManage
  }
}

export default getPollCardActions
