import {GraphQLError} from 'graphql'
import {isNotifierService} from '../../../integrations/platform/notifierRegistry'
import replaceNotificationChannels from '../../../notifications/replaceNotificationChannels'
import {getUserId} from '../../../utils/authorization'
import {CipherId} from '../../../utils/CipherId'
import type {DataLoaderWorker} from '../../graphql'
import type {MutationResolvers, NotificationChannelInput} from '../resolverTypes'

const MAX_CHANNEL_NAME_LENGTH = 255

interface Place {
  teamId?: string | null
  orgId?: string | null
}

/** The channel as it is stored, once the connection is known to be the viewer's and to work in the place */
const getOwnedChannel = async (
  channel: NotificationChannelInput,
  place: Place,
  viewerId: string,
  dataLoader: DataLoaderWorker
) => {
  const {connectionId, channelId, channelName} = channel
  const [integrationId] = CipherId.fromClient(connectionId)
  const integrationAuth = Number.isInteger(integrationId)
    ? await dataLoader.get('integrationAuths').load(integrationId)
    : null
  if (
    !integrationAuth ||
    integrationAuth.userId !== viewerId ||
    !isNotifierService(integrationAuth.service)
  ) {
    throw new GraphQLError('You have not connected that chat tool', {
      extensions: {code: 'FORBIDDEN'}
    })
  }
  const {service, providerId} = integrationAuth
  const {teamId} = place
  const [provider, team] = await Promise.all([
    dataLoader.get('integrationProviders').load(providerId),
    teamId ? dataLoader.get('teams').loadNonNull(teamId) : null
  ])
  const orgId = team?.orgId ?? place.orgId
  const isProviderOfPlace =
    provider?.scope === 'global' ||
    (provider?.scope === 'org' && provider.orgId === orgId) ||
    (provider?.scope === 'team' && !!teamId && provider.teamId === teamId)
  if (!isProviderOfPlace) {
    throw new GraphQLError('That chat tool is not set up for this team or organization', {
      extensions: {code: 'FORBIDDEN'}
    })
  }
  if (provider.authStrategy === 'webhook') {
    return {service, integrationId, channelId: null, channelName: null}
  }
  // the Mattermost plugin gave its token for the one channel it was linked from
  if (provider.authStrategy === 'sharedSecret') {
    return {service, integrationId, channelId: integrationAuth.providerUserId, channelName: null}
  }
  if (!channelId) {
    throw new GraphQLError('Choose a channel', {extensions: {code: 'BAD_USER_INPUT'}})
  }
  return {
    service,
    integrationId,
    channelId,
    channelName: channelName?.slice(0, MAX_CHANNEL_NAME_LENGTH) ?? null
  }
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
