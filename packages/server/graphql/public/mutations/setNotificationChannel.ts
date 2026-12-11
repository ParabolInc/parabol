import {GraphQLError} from 'graphql'
import IntegrationProviderId from '../../../../client/shared/gqlIds/IntegrationProviderId'
import replaceNotificationChannels from '../../../notifications/replaceNotificationChannels'
import {getUserId} from '../../../utils/authorization'
import type {DataLoaderWorker} from '../../graphql'
import type {MutationResolvers, NotificationChannelInput} from '../resolverTypes'

const MAX_CHANNEL_NAME_LENGTH = 255

interface Place {
  teamId?: string | null
  orgId?: string | null
}

/** The channel as it is stored, once the viewer is known to own the connection it belongs to */
const getOwnedChannel = async (
  channel: NotificationChannelInput,
  place: Place,
  viewerId: string,
  dataLoader: DataLoaderWorker
) => {
  const {service, connectionId, channelId, channelName} = channel
  if (service === 'slack') {
    if (!channelId) {
      throw new GraphQLError('Choose a Slack channel', {extensions: {code: 'BAD_USER_INPUT'}})
    }
    const slackAuths = await dataLoader.get('slackAuthByUserId').load(viewerId)
    const isViewerWorkspace = slackAuths.some(
      (auth) => auth.isActive && auth.botAccessToken && auth.slackTeamId === connectionId
    )
    if (!isViewerWorkspace) {
      throw new GraphQLError('You have not connected that Slack workspace', {
        extensions: {code: 'FORBIDDEN'}
      })
    }
    return {
      service,
      connectionId,
      channelId,
      channelName: channelName?.slice(0, MAX_CHANNEL_NAME_LENGTH) ?? null
    }
  }
  if (service !== 'mattermost' && service !== 'msTeams') {
    throw new GraphQLError(`${service} has no channels`, {extensions: {code: 'BAD_USER_INPUT'}})
  }
  const {teamId} = place
  const providerId = IntegrationProviderId.split(connectionId)
  const [provider, team] = await Promise.all([
    Number.isInteger(providerId) ? dataLoader.get('integrationProviders').load(providerId) : null,
    teamId ? dataLoader.get('teams').loadNonNull(teamId) : null
  ])
  const orgId = team?.orgId ?? place.orgId
  const isWebhookOfPlace =
    provider?.service === service &&
    provider.authStrategy === 'webhook' &&
    (provider.scope === 'org'
      ? provider.orgId === orgId
      : provider.scope === 'team' && !!teamId && provider.teamId === teamId)
  if (!isWebhookOfPlace) {
    throw new GraphQLError('That webhook is not set up for this team or organization', {
      extensions: {code: 'FORBIDDEN'}
    })
  }
  return {service, connectionId: String(providerId), channelId: null, channelName: null}
}

const setNotificationChannel: MutationResolvers['setNotificationChannel'] = async (
  _source,
  {teamId, orgId, channel, hasNoChannel},
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)

  // VALIDATION
  const place = teamId ? {teamId} : orgId ? {orgId} : null
  if (!place || (teamId && orgId)) {
    throw new GraphQLError('Give a team or an organization, not both', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  if (hasNoChannel && (channel || !teamId)) {
    throw new GraphQLError('Only a team can be set to post nowhere, and only without a channel', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const ownedChannel = channel
    ? await getOwnedChannel(channel, {teamId, orgId}, viewerId, dataLoader)
    : null

  // RESOLUTION
  await replaceNotificationChannels({
    userId: viewerId,
    place,
    channel: ownedChannel,
    hasNoChannel: !!hasNoChannel
  })
  dataLoader.get('notificationChannelsByUserId').clear(viewerId)
  dataLoader.get('notificationChannelsByTeamId').clearAll()
  return {userId: viewerId}
}

export default setNotificationChannel
