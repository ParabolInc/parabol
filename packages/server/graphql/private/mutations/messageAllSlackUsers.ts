import {GraphQLError} from 'graphql'
import getKysely from '../../../postgres/getKysely'
import SlackServerManager from '../../../utils/SlackServerManager'
import type {MutationResolvers} from '../resolverTypes'

interface MessageSlackUserError {
  userId: string
  error: string
}

const messageAllSlackUsers: MutationResolvers['messageAllSlackUsers'] = async (
  _source,
  {message}
) => {
  // RESOLUTION
  const slackChannels = await getKysely()
    .selectFrom('NotificationChannel')
    .innerJoin('Integration', 'Integration.id', 'NotificationChannel.integrationId')
    .select(['Integration.userId', 'Integration.accessToken', 'NotificationChannel.channelId'])
    .where('Integration.service', '=', 'slack')
    .where('Integration.isActive', '=', true)
    .where('NotificationChannel.teamId', 'is not', null)
    .where('NotificationChannel.channelId', 'is not', null)
    .execute()
  if (!slackChannels.length) {
    throw new GraphQLError('No authorised Slack users', {extensions: {code: 'CONFLICT'}})
  }

  const messagedUserIds = new Set<string>()
  const messagedTeamChannelIds = new Set<string>()
  const errors = [] as MessageSlackUserError[]
  for (const slackChannel of slackChannels) {
    const {accessToken: botAccessToken, userId} = slackChannel
    const teamChannelId = slackChannel.channelId!
    if (!botAccessToken) {
      errors.push({
        userId,
        error: 'No bot access token'
      })
      continue
    }
    const manager = new SlackServerManager(botAccessToken)
    if (!messagedTeamChannelIds.has(teamChannelId)) {
      const postMessageRes = await manager.postMessage(teamChannelId, message)
      messagedTeamChannelIds.add(teamChannelId)
      if (!postMessageRes.ok) {
        errors.push({
          userId,
          error: postMessageRes.error
        })
      } else {
        messagedUserIds.add(userId)
      }
    }
  }

  const data = {messagedUserIds: [...messagedUserIds], errors}
  return data
}

export default messageAllSlackUsers
