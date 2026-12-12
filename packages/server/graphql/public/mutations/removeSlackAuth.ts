import {GraphQLError} from 'graphql'
import getKysely from '../../../postgres/getKysely'
import {getUserId} from '../../../utils/authorization'
import removeSlackAuths from '../../mutations/helpers/removeSlackAuths'
import type {MutationResolvers} from '../resolverTypes'

/** Disconnects the viewer from a workspace on every team, and forgets each channel they chose in it */
const removeSlackWorkspace = async (userId: string, slackTeamId: string) => {
  const removedAuths = await getKysely()
    .with('RemoveChannels', (qb) =>
      qb
        .deleteFrom('NotificationChannel')
        .where('userId', '=', userId)
        .where('service', '=', 'slack')
        .where('connectionId', '=', slackTeamId)
    )
    .updateTable('SlackAuth')
    .set({botAccessToken: null, isActive: false})
    .where('userId', '=', userId)
    .where('slackTeamId', '=', slackTeamId)
    .returning('id')
    .execute()
  return removedAuths.map(({id}) => id)
}

const removeSlackAuth: MutationResolvers['removeSlackAuth'] = async (
  _source,
  {teamId, slackTeamId},
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)

  // VALIDATION
  if (!teamId === !slackTeamId) {
    throw new GraphQLError('Give a team or a Slack workspace, not both', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }

  // RESOLUTION
  if (slackTeamId) {
    const authIds = await removeSlackWorkspace(viewerId, slackTeamId)
    dataLoader.clearAll('slackAuths')
    dataLoader.get('notificationChannelsByUserId').clear(viewerId)
    dataLoader.get('notificationChannelsByTeamId').clearAll()
    if (authIds.length === 0) {
      throw new GraphQLError('You have not connected that Slack workspace', {
        extensions: {code: 'NOT_FOUND'}
      })
    }
    return {authId: authIds[0], teamId: null, userId: viewerId}
  }
  const res = await removeSlackAuths(viewerId, teamId!, true)
  if (!res.authIds) {
    throw new GraphQLError(res.error ?? 'Failed to remove Slack auth', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const authId = res.authIds[0]

  return {authId, teamId: teamId!, userId: viewerId}
}

export default removeSlackAuth
