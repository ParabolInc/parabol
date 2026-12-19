interface PollCloser {
  id: string
  preferredName: string
}

const getPollClosedNote = (closedBy: PollCloser | null | undefined, viewerId: string) => {
  if (!closedBy) return 'Closed when the meeting ended'
  return closedBy.id === viewerId ? 'Closed by you' : `Closed by ${closedBy.preferredName}`
}

export default getPollClosedNote
