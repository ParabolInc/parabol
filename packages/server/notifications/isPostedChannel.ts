import type {NotificationChannel} from '../postgres/types'
import type {ChatService} from './notificationEventWays'

/** A channel row that posts somewhere. The other kind only records that a team posts nowhere */
export type PostedNotificationChannel = NotificationChannel & {
  service: ChatService
  integrationId: number
}

const isPostedChannel = (channel: NotificationChannel): channel is PostedNotificationChannel =>
  channel.service !== null && channel.integrationId !== null

export default isPostedChannel
