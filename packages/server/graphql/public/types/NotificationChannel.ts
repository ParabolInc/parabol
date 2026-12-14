import {getNotifyCapability} from '../../../integrations/platform/notifierRegistry'
import type {PostedNotificationChannel} from '../../../notifications/isPostedChannel'
import {CipherId} from '../../../utils/CipherId'
import type {NotificationChannelResolvers} from '../resolverTypes'

export type NotificationChannelSource = PostedNotificationChannel

const NotificationChannel: NotificationChannelResolvers = {
  id: ({id}) => CipherId.toClient(id, 'notificationChannel'),
  connectionId: ({integrationId}) => CipherId.toClient(integrationId, 'integration'),
  connectionName: async ({service, integrationId}, _args, {dataLoader}) => {
    const integrationAuth = await dataLoader.get('integrationAuths').load(integrationId)
    const provider = integrationAuth
      ? await dataLoader.get('integrationProviders').load(integrationAuth.providerId)
      : null
    const notify = getNotifyCapability(service)
    return (
      (integrationAuth && notify?.getConnectionName(integrationAuth, provider ?? null)) || service
    )
  }
}

export default NotificationChannel
