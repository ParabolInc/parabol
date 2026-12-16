interface PastMeetingPaneStateInput {
  isActive: boolean
  isTeamArchived: boolean
  locked: boolean
  canUpgrade: boolean
}

export interface PastMeetingPaneState {
  note: 'teamArchived' | null
  showsActions: boolean
  showsLockedCard: boolean
  showsRecap: boolean
  showsSummary: boolean
  showsResolvedLine: boolean
}

const getPastMeetingPaneState = ({
  isActive,
  isTeamArchived,
  locked,
  canUpgrade
}: PastMeetingPaneStateInput): PastMeetingPaneState => {
  const isOpen = !isTeamArchived && !locked
  const showsLockedCard = !isTeamArchived && locked && canUpgrade
  return {
    note: isTeamArchived ? 'teamArchived' : null,
    showsActions: isOpen && isActive,
    showsLockedCard,
    showsRecap: !showsLockedCard,
    showsSummary: isOpen,
    showsResolvedLine: !isActive
  }
}

export default getPastMeetingPaneState
