import {GraphQLError} from 'graphql'
import getKysely from '../../../postgres/getKysely'
import removeIntegrations from '../../../postgres/queries/removeIntegrations'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'

const unlinkMattermostChannel: MutationResolvers['unlinkMattermostChannel'] = async (
  _source,
  {teamId, channelId},
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)
  const pg = getKysely()

  // VALIDATION
  const teamChannels = await dataLoader.get('notificationChannelsByTeamId').load(teamId)
  const linkedChannels = teamChannels.filter(
    (channel) =>
      channel.service === 'mattermost' && !channel.isDefault && channel.channelId === channelId
  )
  if (linkedChannels.length === 0) {
    throw new GraphQLError('Channel not found', {extensions: {code: 'NOT_FOUND'}})
  }

  // RESOLUTION
  // like a webhook, a linked channel is the team's, so unlinking it stops everyone's link to it from the team
  await pg
    .deleteFrom('NotificationChannel')
    .where(
      'id',
      'in',
      linkedChannels.map(({id}) => id)
    )
    .execute()
  // the plugin gave each login its token for this channel alone, so a login goes once no team posts there
  const integrationIds = [...new Set(linkedChannels.map(({integrationId}) => integrationId))]
  const usedIntegrations = await pg
    .selectFrom('NotificationChannel')
    .select('integrationId')
    .where('integrationId', 'in', integrationIds)
    .execute()
  await removeIntegrations(
    integrationIds.filter(
      (integrationId) => !usedIntegrations.some((used) => used.integrationId === integrationId)
    )
  )
  dataLoader.clearAll('integrations')
  dataLoader.get('notificationChannelsByUserId').clearAll()
  dataLoader.get('notificationChannelsByTeamId').clear(teamId)
  return {teamId, userId: viewerId}
}

export default unlinkMattermostChannel
