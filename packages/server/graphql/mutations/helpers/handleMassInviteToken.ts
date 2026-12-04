import {InvitationTokenError} from 'parabol-client/types/constEnums'
import generateUID from '../../../generateUID'
import getKysely from '../../../postgres/getKysely'
import {verifyMassInviteToken} from '../../../utils/massInviteToken'
import type {DataLoaderWorker} from '../../graphql'

const handleMassInviteToken = async (
  invitationToken: string,
  email: string,
  tms: string[],
  dataLoader: DataLoaderWorker
) => {
  const validToken = await verifyMassInviteToken(invitationToken, dataLoader)
  if ('error' in validToken) return {error: validToken.error}
  const {teamId, userId: invitedBy, exp: expiresAt, meetingId} = validToken
  const team = await dataLoader.get('teams').load(teamId)
  if (!team || team.isArchived) return {error: InvitationTokenError.NOT_FOUND}
  if (tms?.includes(teamId)) {
    return {error: InvitationTokenError.ALREADY_ACCEPTED, teamId, meetingId}
  }
  const invitation = {
    id: generateUID(),
    token: invitationToken,
    invitedBy,
    meetingId,
    teamId,
    expiresAt,
    email,
    isMassInvite: true
  }
  await getKysely().insertInto('TeamInvitation').values(invitation).execute()
  return {invitation}
}

export default handleMassInviteToken
