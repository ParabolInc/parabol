import formatMonthDay from '../../utils/date/formatMonthDay'
import relativeDate from '../../utils/date/relativeDate'
import type {TeamInvitationState} from './getTeamInvitationState'

interface TeamInvitationCardFacts {
  readonly expiresAt: string
  readonly acceptedAt: string | null | undefined
  readonly inviter: {readonly preferredName: string}
}

const getTeamInvitationCardLine = (
  state: TeamInvitationState,
  invitation: TeamInvitationCardFacts,
  now: number
) => {
  const {expiresAt, acceptedAt, inviter} = invitation
  const invitedBy = `Invited by ${inviter.preferredName}`
  switch (state) {
    case 'open':
      return `${invitedBy} · the invitation expires ${formatMonthDay(expiresAt)}`
    case 'joined':
      return acceptedAt
        ? `${invitedBy} · you joined ${relativeDate(acceptedAt, {now: new Date(now), smallDiff: 'just now'})}`
        : invitedBy
    case 'expired':
      return `${invitedBy} · the invitation expired ${formatMonthDay(expiresAt)}`
    case 'used':
      return invitedBy
  }
}

export default getTeamInvitationCardLine
