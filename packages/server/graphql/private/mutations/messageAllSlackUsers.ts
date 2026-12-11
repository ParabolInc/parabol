import {GraphQLError} from 'graphql'
import {selectSlackAuths} from '../../../postgres/select'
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
  const allSlackAuths = await selectSlackAuths()
    .leftJoin('NotificationChannel', (join) =>
      join
        .onRef('NotificationChannel.userId', '=', 'SlackAuth.userId')
        .onRef('NotificationChannel.teamId', '=', 'SlackAuth.teamId')
        .on('NotificationChannel.service', '=', 'slack')
    )
    .select('NotificationChannel.channelId as teamChannelId')
    .where('isActive', '=', true)
    .execute()
  if (!allSlackAuths.length) {
    throw new GraphQLError('No authorised Slack users', {extensions: {code: 'CONFLICT'}})
  }

  const messagedUserIds = new Set<string>()
  const messagedTeamChannelIds = new Set<string>()
  const errors = [] as MessageSlackUserError[]
  for (const slackAuth of allSlackAuths) {
    const {botAccessToken, userId} = slackAuth
    const teamChannelId = slackAuth.teamChannelId ?? slackAuth.defaultTeamChannelId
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
