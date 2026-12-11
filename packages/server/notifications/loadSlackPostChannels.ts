import type {DataLoaderInstance} from '../dataloader/RootDataLoader'
import isValid from '../graphql/isValid'
import type {NotificationEvent} from './notificationEventWays'

/**
 * Where Slack posts an event for a team: once in each channel of someone who wants the event there,
 * with a bot token of theirs for that channel's workspace
 */
const loadSlackPostChannels = async (
  dataLoader: DataLoaderInstance,
  teamId: string,
  event: NotificationEvent
) => {
  // TEAM_HEALTH_RESPONSE_DUE is each member's own direct-message choice (see sendNotificationToUser), so the
  // channel post for the reminder follows what they chose for a meeting starting
  const channelEvent = event === 'TEAM_HEALTH_RESPONSE_DUE' ? 'meetingStart' : event
  const teamChannels = await dataLoader.get('notificationChannelsByTeamId').load(teamId)
  const memberChannels = await Promise.all(
    teamChannels
      .filter(({service}) => service === 'slack')
      .map(async ({userId, connectionId, channelId, directChannelId}) => {
        const [ways, slackAuths] = await Promise.all([
          dataLoader.get('notificationWays').load({userId, teamId, event: channelEvent}),
          dataLoader.get('slackAuthByUserId').load(userId)
        ])
        if (!ways.includes('slack')) return null
        const workspaceAuths = slackAuths.filter(
          (auth) => auth.isActive && auth.botAccessToken && auth.slackTeamId === connectionId
        )
        const auth = workspaceAuths.find((auth) => auth.teamId === teamId) ?? workspaceAuths[0]
        if (!auth) return null
        // the timer running out is the member's own alert, sent to them directly unless it always went to a channel
        const postChannelId =
          event === 'MEETING_STAGE_TIME_LIMIT_END'
            ? (directChannelId ?? auth.slackUserId)
            : channelId
        return postChannelId ? {channelId: postChannelId, auth} : null
      })
  )
  const postedChannelIds = new Set<string>()
  return memberChannels.filter(isValid).filter(({channelId}) => {
    if (postedChannelIds.has(channelId)) return false
    postedChannelIds.add(channelId)
    return true
  })
}

export default loadSlackPostChannels
