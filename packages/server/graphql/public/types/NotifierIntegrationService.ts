import {isNotifierService} from '../../../integrations/platform/notifierRegistry'
import {notificationEvents} from '../../../notifications/notificationEventWays'
import type {NotifierIntegrationServiceResolvers} from '../resolverTypes'
import {TYPENAME_BY_SERVICE} from './IntegrationService'

const NotifierIntegrationService: NotifierIntegrationServiceResolvers = {
  __resolveType: ({service}) => (isNotifierService(service) ? TYPENAME_BY_SERVICE[service] : null),
  notificationChannel: async ({service, teamId, userId}, _args, {dataLoader}) => {
    const teamChannels = await dataLoader.get('notificationChannelsByTeamId').load(teamId)
    return (
      teamChannels.find((channel) => channel.userId === userId && channel.service === service) ??
      null
    )
  },
  notificationEvents: async ({service, teamId, userId}, _args, {dataLoader}) => {
    const waysByEvent = await Promise.all(
      notificationEvents.map((event) =>
        dataLoader.get('notificationWays').load({userId, teamId, event})
      )
    )
    return notificationEvents.filter((_event, idx) =>
      (waysByEvent[idx] as readonly string[]).includes(service)
    )
  }
}

export default NotifierIntegrationService
