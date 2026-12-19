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
  const {isAuthor, isFacilitator, hasVotes, hasReplies, isClosed, isMeetingEnded, canOpenDraft} =
    state
  const canManage = isAuthor || isFacilitator
  const isOpen = !isClosed && !isMeetingEnded
  return {
    canEdit: isAuthor && isOpen && !hasVotes && !hasReplies && canOpenDraft,
    canClose: canManage && isOpen,
    canDelete: canManage
  }
}

export default getPollCardActions
