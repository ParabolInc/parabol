import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import {isNotNull} from '../../../../client/utils/predicates'
import isMattermostPluginClient from '../../../integrations/mattermost/isMattermostPluginClient'
import loadMattermostPluginProvider from '../../../integrations/mattermost/loadMattermostPluginProvider'
import getKysely from '../../../postgres/getKysely'
import logError from '../../../utils/logError'
import type {MutationResolvers} from '../resolverTypes'

const linkMattermostChannel: MutationResolvers['linkMattermostChannel'] = async (
  _source,
  {teamId, channelId, webhookToken},
  context
) => {
  const {authToken, dataLoader} = context
  const pg = getKysely()

  // VALIDATION
  const mattermostProvider = await loadMattermostPluginProvider(dataLoader, teamId)
  if (!mattermostProvider) {
    throw new GraphQLError('Mattermost integration not found', {extensions: {code: 'NOT_FOUND'}})
  }
  if (webhookToken && webhookToken.length > 255) {
    throw new GraphQLError('webhookToken must be at most 255 characters', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const {id: providerId, scope, serverBaseUrl} = mattermostProvider
  if (scope !== 'global' && !(await isMattermostPluginClient(authToken, serverBaseUrl))) {
    throw new GraphQLError(
      "Link channels from the Parabol plugin on your organization's Mattermost server",
      {extensions: {code: 'FORBIDDEN'}}
    )
  }

  // TODO: we could verify the channel exists in Mattermost here

  // RESOLUTION
  const teamNotificationSettings = await pg
    .insertInto('TeamNotificationSettings')
    .columns(['providerId', 'teamId', 'events', 'channelId', 'webhookToken', 'serverBaseUrl'])
    .values(() => ({
      providerId,
      teamId,
      events: sql`enum_range(NULL::"SlackNotificationEventEnum")`,
      channelId,
      webhookToken: webhookToken || null,
      serverBaseUrl
    }))
    .onConflict((oc) =>
      oc.columns(['providerId', 'teamId', 'channelId']).doUpdateSet({
        events: (eb) => eb.ref('excluded.events'),
        serverBaseUrl: (eb) => eb.ref('excluded.serverBaseUrl'),
        webhookToken: (eb) =>
          eb.fn.coalesce('excluded.webhookToken', 'TeamNotificationSettings.webhookToken')
      })
    )
    .returningAll()
    .executeTakeFirst()

  if (!teamNotificationSettings) {
    logError(new Error('Linking Mattermost Channel failed'), {
      tags: {teamId, channelId}
    })
    throw new GraphQLError('Linking failed', {extensions: {code: 'SERVICE_UNAVAILABLE'}})
  }

  const settings = await dataLoader
    .get('teamNotificationSettingsByProviderIdAndTeamId')
    .load({providerId, teamId})
  const linkedChannels = settings.map(({channelId}) => channelId).filter(isNotNull)

  const data = {teamId, linkedChannels, teamNotificationSettings}
  return data
}

export default linkMattermostChannel
