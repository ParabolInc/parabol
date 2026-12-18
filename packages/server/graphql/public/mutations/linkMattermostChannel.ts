import {GraphQLError} from 'graphql'
import loadMattermostPluginProvider from '../../../integrations/mattermost/loadMattermostPluginProvider'
import upsertTeamNotificationChannel from '../../../notifications/upsertTeamNotificationChannel'
import getKysely from '../../../postgres/getKysely'
import upsertIntegration from '../../../postgres/queries/upsertIntegration'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'

const MAX_COLUMN_LENGTH = 255

const linkMattermostChannel: MutationResolvers['linkMattermostChannel'] = async (
  _source,
  {teamId, channelId, channelName, webhookToken},
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)

  // VALIDATION
  if (channelId.length > MAX_COLUMN_LENGTH || (webhookToken?.length ?? 0) > MAX_COLUMN_LENGTH) {
    throw new GraphQLError('channelId and webhookToken must be at most 255 characters', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const mattermostProvider = await loadMattermostPluginProvider(dataLoader, teamId)
  if (!mattermostProvider) {
    throw new GraphQLError('Mattermost integration not found', {extensions: {code: 'NOT_FOUND'}})
  }

  // RESOLUTION
  const integrationId = await getKysely()
    .transaction()
    .execute(async (trx) => {
      // the lock lasts until the login is saved, so a server change either fails this check or removes the login
      const currentProvider = await trx
        .selectFrom('IntegrationProvider')
        .select('serverBaseUrl')
        .where('id', '=', mattermostProvider.id)
        .forShare()
        .executeTakeFirst()
      if (currentProvider?.serverBaseUrl !== mattermostProvider.serverBaseUrl) {
        throw new GraphQLError(
          'The Mattermost server for this team changed. Link the channel again',
          {
            extensions: {code: 'CONFLICT'}
          }
        )
      }
      // the plugin's token only lets Parabol post to this one channel, so the channel is the login
      return upsertIntegration(trx, {
        userId: viewerId,
        provider: mattermostProvider,
        teamId,
        isUsedWhereConnected: true,
        providerUserId: channelId,
        meta: channelName ? {channelName: channelName.slice(0, MAX_COLUMN_LENGTH)} : null,
        tokens: webhookToken ? {accessToken: webhookToken} : undefined
      })
    })
  await upsertTeamNotificationChannel({
    userId: viewerId,
    teamId,
    service: 'mattermost',
    integrationId,
    channelId
  })
  dataLoader.clearAll('integrations')
  dataLoader.get('notificationChannelsByUserId').clear(viewerId)
  dataLoader.get('notificationChannelsByTeamId').clear(teamId)
  return {teamId, userId: viewerId}
}

export default linkMattermostChannel
