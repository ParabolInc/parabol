import notificationEventWays, {
  isDeliverable,
  type NotificationEvent,
  type NotificationWay
} from '../../../notifications/notificationEventWays'
import type {NotificationEventSettingResolvers} from '../resolverTypes'

export type NotificationEventSettingSource = {
  event: NotificationEvent
  ways: readonly NotificationWay[]
}

const NotificationEventSetting: NotificationEventSettingResolvers = {
  ways: ({event, ways}) => ways.filter((way) => isDeliverable(event, way)),
  deliverableWays: ({event}) =>
    notificationEventWays[event].deliverableWays.filter((way) => isDeliverable(event, way))
}

export default NotificationEventSetting
