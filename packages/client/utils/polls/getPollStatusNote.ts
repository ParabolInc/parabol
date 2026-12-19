interface PollStatusFacts {
  isClosed: boolean
  closedByName: string | null
  isClosedByViewer: boolean
  isViewerAuthor: boolean
  areResultsHeldUntilClose: boolean
  allowMultiple: boolean
  hasViewerVoted: boolean
}

const getPollStatusNote = (facts: PollStatusFacts): string => {
  const {isClosed, closedByName, isClosedByViewer, isViewerAuthor} = facts
  const {areResultsHeldUntilClose, allowMultiple, hasViewerVoted} = facts
  if (isClosed) {
    if (isClosedByViewer) return 'Closed by you'
    return closedByName ? `Closed by ${closedByName}` : 'Closed when the meeting ended'
  }
  if (areResultsHeldUntilClose) {
    return isViewerAuthor ? 'Results show when you close it' : 'Results show when the poll closes'
  }
  if (allowMultiple) return 'Pick as many as you like'
  return hasViewerVoted ? 'Pick another to change your vote' : 'Vote to see results'
}

export default getPollStatusNote
