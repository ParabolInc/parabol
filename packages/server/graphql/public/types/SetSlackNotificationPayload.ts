import type {ChatNotificationEvent} from '../../mutations/helpers/notifications/Notifier'
import loadSlackNotifications from '../mutations/helpers/loadSlackNotifications'
import type {SetSlackNotificationPayloadResolvers} from '../resolverTypes'

export type SetSlackNotificationPayloadSource = {
  events: ChatNotificationEvent[]
  teamId: string
  userId: string
}

const SetSlackNotificationPayload: SetSlackNotificationPayloadResolvers = {
  slackNotifications: async ({events, teamId, userId}, _args, {dataLoader}) => {
    const slackAuths = await dataLoader.get('slackAuthByUserId').load(userId)
    const slackAuth = slackAuths.find((auth) => auth.teamId === teamId)
    if (!slackAuth) return null
    const slackNotifications = await loadSlackNotifications(dataLoader, slackAuth)
    return slackNotifications.filter(({event}) => events.some((changed) => changed === event))
  },

  user: ({userId}, _args, {dataLoader}) => {
    return dataLoader.get('users').loadNonNull(userId)
  }
}

export default SetSlackNotificationPayload
