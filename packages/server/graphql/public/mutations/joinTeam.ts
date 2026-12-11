import {GraphQLError} from 'graphql'
import TeamMemberId from '../../../../client/shared/gqlIds/TeamMemberId'
import {SubscriptionChannel} from '../../../../client/types/constEnums'
import acceptTeamInvitationSafe from '../../../safeMutations/acceptTeamInvitation'
import {getUserId} from '../../../utils/authorization'
import publish from '../../../utils/publish'
import type {MutationResolvers} from '../resolverTypes'
import addTeamToAuthToken from './helpers/addTeamToAuthToken'

const joinTeam: MutationResolvers['joinTeam'] = async (_source, {teamId}, context) => {
  const {authToken, dataLoader, socketId: mutatorId} = context
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}
  const viewerId = getUserId(authToken)
  const teamMemberId = TeamMemberId.join(teamId, viewerId)
  const [team, teamMember] = await Promise.all([
    dataLoader.get('teams').loadNonNull(teamId),
    dataLoader.get('teamMembers').load(teamMemberId)
  ])

  if (team.isArchived) {
    throw new GraphQLError('Team not found', {extensions: {code: 'NOT_FOUND'}})
  }

  const data = {teamId, teamMemberId}

  // a socket whose token predates the team offers to join it, so a member gets the team instead of joining twice
  if (teamMember?.isNotRemoved) {
    await addTeamToAuthToken(context, teamId)
    return data
  }

  if (!team.isPublic) {
    throw new GraphQLError('This team is not public', {extensions: {code: 'FORBIDDEN'}})
  }

  await acceptTeamInvitationSafe(team, viewerId, dataLoader)
  await addTeamToAuthToken(context, teamId)

  // Tell the rest of the team about the new team member
  publish(SubscriptionChannel.TEAM, teamId, 'JoinTeamPayload', data, subOptions)

  return data
}

export default joinTeam
