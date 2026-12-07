import {GraphQLError} from 'graphql'
import TeamMemberId from '../../../../client/shared/gqlIds/TeamMemberId'
import {SubscriptionChannel} from '../../../../client/types/constEnums'
import acceptTeamInvitationSafe from '../../../safeMutations/acceptTeamInvitation'
import {getUserId, isTeamMember} from '../../../utils/authorization'
import publish from '../../../utils/publish'
import type {MutationResolvers} from '../resolverTypes'
import addTeamToAuthToken from './helpers/addTeamToAuthToken'

const joinTeam: MutationResolvers['joinTeam'] = async (_source, {teamId}, context) => {
  const {authToken, dataLoader, socketId: mutatorId} = context
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}
  const viewerId = getUserId(authToken)

  if (isTeamMember(authToken, teamId)) {
    throw new GraphQLError('You are already a member of this team', {
      extensions: {code: 'CONFLICT'}
    })
  }

  const team = await dataLoader.get('teams').loadNonNull(teamId)

  if (team.isArchived) {
    throw new GraphQLError('Team not found', {extensions: {code: 'NOT_FOUND'}})
  }

  if (!team.isPublic) {
    throw new GraphQLError('This team is not public', {extensions: {code: 'FORBIDDEN'}})
  }

  await acceptTeamInvitationSafe(team, viewerId, dataLoader)
  await addTeamToAuthToken(context, teamId)
  const teamMemberId = TeamMemberId.join(teamId, viewerId)

  const data = {
    teamId,
    teamMemberId
  }

  // Tell the rest of the team about the new team member
  publish(SubscriptionChannel.TEAM, teamId, 'JoinTeamPayload', data, subOptions)

  return {
    teamId,
    teamMemberId
  }
}

export default joinTeam
