import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import {isNotNull} from '../../../../client/utils/predicates'
import loadMattermostPluginProvider from '../../../integrations/mattermost/loadMattermostPluginProvider'
import getKysely from '../../../postgres/getKysely'
import logError from '../../../utils/logError'
import type {MutationResolvers} from '../resolverTypes'

const linkMattermostChannel: MutationResolvers['linkMattermostChannel'] = async (
  _source,
  {teamId, channelId, webhookToken},
  context
) => {
  const {dataLoader} = context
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
  const {id: providerId} = mattermostProvider

  // TODO: we could verify the channel exists in Mattermost here

  // RESOLUTION
  const teamNotificationSettings = await pg
    .insertInto('TeamNotificationSettings')
    .columns(['providerId', 'teamId', 'events', 'channelId', 'webhookToken'])
    .values(() => ({
      providerId,
      teamId,
      events: sql`enum_range(NULL::"SlackNotificationEventEnum")`,
      channelId,
      webhookToken: webhookToken || null
    }))
    .onConflict((oc) =>
      oc.columns(['providerId', 'teamId', 'channelId']).doUpdateSet({
        events: (eb) => eb.ref('excluded.events'),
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
