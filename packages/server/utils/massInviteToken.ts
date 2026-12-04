import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import {InvitationTokenError} from 'parabol-client/types/constEnums'
import type {DataLoaderWorker} from '../graphql/graphql'
import type {Team, User} from '../postgres/types'
import {isUserOrgAdmin} from './authorization'

interface ErrorRes {
  error: InvitationTokenError
  // present when the link expired, so its page can still name the team
  inviter?: User
  team?: Team
}

interface SuccessRes {
  inviter: User
  team: Team
  meetingId: string | null
  exp: Date
}

export const verifyMassInviteToken = async (
  token: string,
  dataLoader: DataLoaderWorker
): Promise<ErrorRes | SuccessRes> => {
  const massInvitation = await dataLoader.get('massInvitations').load(token)
  if (!massInvitation) return {error: InvitationTokenError.NOT_FOUND}
  const {expiration, teamId, userId, meetingId} = massInvitation
  const [inviter, team, teamMember] = await Promise.all([
    dataLoader.get('users').load(userId),
    dataLoader.get('teams').load(teamId),
    dataLoader.get('teamMembers').load(TeamMemberId.join(teamId, userId))
  ])
  if (!inviter || !team || team.isArchived) return {error: InvitationTokenError.NOT_FOUND}
  // A link works only while its creator could still make one. Keep this in step with Team.massInvitation in permissions.ts
  const canStillInvite =
    teamMember?.isNotRemoved || (await isUserOrgAdmin(userId, team.orgId, dataLoader))
  if (!canStillInvite) return {error: InvitationTokenError.NOT_FOUND}
  if (expiration < new Date()) return {error: InvitationTokenError.EXPIRED, inviter, team}
  return {inviter, team, meetingId, exp: expiration}
}
