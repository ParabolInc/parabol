import type {Selectable} from 'kysely'
import TeamNotificationSettingsId from '../../../../client/shared/gqlIds/TeamNotificationSettingsId'
import type {TeamNotificationSettings as TeamNotificationSettingsDB} from '../../../postgres/types/pg'
import type {ChatNotificationEvent} from '../../mutations/helpers/notifications/Notifier'
import loadWebhookUserIds from '../mutations/helpers/loadWebhookUserIds'
import type {TeamNotificationSettingsResolvers} from '../resolverTypes'

export type TeamNotificationSettingsSource = Selectable<TeamNotificationSettingsDB>

const WEBHOOK_EVENTS = [
  'meetingStart',
  'meetingEnd',
  'MEETING_STAGE_TIME_LIMIT_START',
  'MEETING_STAGE_TIME_LIMIT_END',
  'STANDUP_RESPONSE_SUBMITTED',
  'TEAM_HEALTH_RESPONSE_DUE'
] as const satisfies readonly ChatNotificationEvent[]

const TeamNotificationSettings: TeamNotificationSettingsResolvers = {
  id: ({id}) => TeamNotificationSettingsId.join(id),
  // a channel linked from the Mattermost plugin keeps its own list. A webhook posts what those who turned it on chose
  events: async ({providerId, teamId, channelId, events}, _args, {dataLoader}) => {
    if (channelId !== null) return events
    const webhookUsers = await loadWebhookUserIds(dataLoader, teamId, providerId)
    const isOnByEvent = await Promise.all(
      WEBHOOK_EVENTS.map(async (event) => {
        const waysByUser = await Promise.all(
          webhookUsers.map(({userId}) =>
            dataLoader.get('notificationWays').load({userId, teamId, event})
          )
        )
        return waysByUser.some((ways, idx) => ways.includes(webhookUsers[idx]!.service))
      })
    )
    return WEBHOOK_EVENTS.filter((_event, idx) => isOnByEvent[idx])
  }
}

export default TeamNotificationSettings
