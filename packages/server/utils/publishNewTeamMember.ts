import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import publish from './publish'

// Teammates' clients announce the member only when the payload has a team, which their snackbar names
const publishNewTeamMember = (
  teamId: string,
  userId: string,
  {isAnnounced}: {isAnnounced: boolean}
) => {
  const teamMemberId = TeamMemberId.join(teamId, userId)
  publish(
    SubscriptionChannel.TEAM,
    teamId,
    'AcceptTeamInvitationPayload',
    isAnnounced ? {teamId, teamMemberId} : {teamMemberId}
  )
}

export default publishNewTeamMember
