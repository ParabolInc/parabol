import {InvitationTokenError} from 'parabol-client/types/constEnums'
import getKysely from '../../../postgres/getKysely'
import {selectNotifications} from '../../../postgres/select'

const handleTeamInviteToken = async (
  invitationToken: string,
  viewer: {id: string; email: string},
  tms: string[],
  notificationId?: string
) => {
  const {id: viewerId, email} = viewer
  const pg = getKysely()
  const invitation = await pg
    .selectFrom('TeamInvitation')
    .innerJoin('Team', 'Team.id', 'TeamInvitation.teamId')
    .selectAll('TeamInvitation')
    .select('Team.isArchived')
    .where('TeamInvitation.token', '=', invitationToken)
    .where('TeamInvitation.email', '=', email)
    .limit(1)
    .executeTakeFirst()
  if (!invitation) return {error: InvitationTokenError.NOT_FOUND}
  const {expiresAt, isArchived} = invitation
  if (isArchived) return {error: InvitationTokenError.EXPIRED}
  if (expiresAt.getTime() < Date.now()) {
    // using the notification has no expiry
    const notification = notificationId
      ? await selectNotifications()
          .where('id', '=', notificationId)
          .where('userId', '=', viewerId)
          .executeTakeFirst()
      : undefined
    if (!notification) {
      return {error: InvitationTokenError.EXPIRED}
    }
  }
  const {acceptedAt, teamId, meetingId} = invitation
  if (acceptedAt || tms?.includes(teamId)) {
    return {error: InvitationTokenError.ALREADY_ACCEPTED, teamId, meetingId}
  }
  return {invitation}
}

export default handleTeamInviteToken
