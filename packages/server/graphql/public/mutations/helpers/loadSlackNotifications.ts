import type {SlackAuth, SlackNotification} from '../../../../postgres/types'
import type {DataLoaderWorker} from '../../../graphql'
import type {ChatNotificationEvent} from '../../../mutations/helpers/notifications/Notifier'
import {slackNotificationEventTypeLookup} from '../../types/SlackNotification'

const SLACK_NOTIFICATION_EVENTS = [
  'meetingStart',
  'meetingEnd',
  'MEETING_STAGE_TIME_LIMIT_START',
  'STANDUP_RESPONSE_SUBMITTED',
  'MEETING_STAGE_TIME_LIMIT_END',
  'TEAM_HEALTH_RESPONSE_DUE'
] as const satisfies readonly ChatNotificationEvent[]

/** What the team's Integrations page shows for a member's Slack: each event and the channel it goes to, null when it is off */
const loadSlackNotifications = async (
  dataLoader: DataLoaderWorker,
  slackAuth: Pick<SlackAuth, 'userId' | 'teamId' | 'slackUserId'>
): Promise<SlackNotification[]> => {
  const {userId, teamId, slackUserId} = slackAuth
  const [teamChannels, waysByEvent] = await Promise.all([
    dataLoader.get('notificationChannelsByTeamId').load(teamId),
    Promise.all(
      SLACK_NOTIFICATION_EVENTS.map((event) =>
        dataLoader.get('notificationWays').load({userId, teamId, event})
      )
    )
  ])
  const slackChannel = teamChannels.find(
    (channel) => channel.userId === userId && channel.service === 'slack'
  )
  return SLACK_NOTIFICATION_EVENTS.map((event, idx) => {
    const eventChannelId =
      slackNotificationEventTypeLookup[event] === 'team'
        ? (slackChannel?.channelId ?? null)
        : event === 'MEETING_STAGE_TIME_LIMIT_END'
          ? (slackChannel?.directChannelId ?? slackUserId)
          : slackUserId
    return {
      id: `${teamId}:${userId}:${event}`,
      event,
      teamId,
      userId,
      channelId: waysByEvent[idx]!.includes('slack') ? eventChannelId : null
    }
  })
}

export default loadSlackNotifications
