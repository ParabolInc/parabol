import {InvitationTokenError} from 'parabol-client/types/constEnums'
import getKysely from '../../../postgres/getKysely'

const handleTeamInviteToken = async (invitationToken: string, email: string, tms: string[]) => {
  const pg = getKysely()
  const invitation = await pg
    .selectFrom('TeamInvitation')
    .selectAll()
    .where('token', '=', invitationToken)
    .where('email', '=', email)
    .limit(1)
    .executeTakeFirst()
  if (!invitation) return {error: InvitationTokenError.NOT_FOUND}
  const {acceptedAt, expiresAt, teamId, meetingId} = invitation
  if (acceptedAt || tms?.includes(teamId)) {
    return {error: InvitationTokenError.ALREADY_ACCEPTED, teamId, meetingId}
  }
  if (expiresAt.getTime() < Date.now()) {
    return {error: InvitationTokenError.EXPIRED}
  }
  return {invitation}
}

export default handleTeamInviteToken
