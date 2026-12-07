export type TeamInvitationState = 'open' | 'joined' | 'expired' | 'used'

interface TeamInvitationFacts {
  readonly isViewerOnTeam: boolean
  readonly acceptedAt: string | null | undefined
  readonly expiresAt: string
}

const getTeamInvitationState = (
  invitation: TeamInvitationFacts,
  now: number
): TeamInvitationState => {
  if (invitation.isViewerOnTeam) return 'joined'
  if (invitation.acceptedAt) return 'used'
  if (new Date(invitation.expiresAt).getTime() < now) return 'expired'
  return 'open'
}

export default getTeamInvitationState
