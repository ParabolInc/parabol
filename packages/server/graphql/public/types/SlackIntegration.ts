import {getUserId} from '../../../utils/authorization'
import loadSlackNotifications from '../mutations/helpers/loadSlackNotifications'
import type {SlackIntegrationResolvers} from '../resolverTypes'

const SlackIntegration: SlackIntegrationResolvers = {
  isActive: ({isActive, botAccessToken}) => !!(isActive && botAccessToken),

  botAccessToken: async ({botAccessToken, userId}, _args, {authToken}) => {
    const viewerId = getUserId(authToken)
    return viewerId === userId ? botAccessToken : null
  },

  defaultTeamChannelId: async ({userId, teamId, defaultTeamChannelId}, _args, {dataLoader}) => {
    const teamChannels = await dataLoader.get('notificationChannelsByTeamId').load(teamId)
    const slackChannel = teamChannels.find(
      (channel) => channel.userId === userId && channel.service === 'slack'
    )
    return slackChannel?.channelId ?? defaultTeamChannelId
  },

  notifications: (slackAuth, _args, {dataLoader}) => {
    return loadSlackNotifications(dataLoader, slackAuth)
  }
}

export default SlackIntegration
