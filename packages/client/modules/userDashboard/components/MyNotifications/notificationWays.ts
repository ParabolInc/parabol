import type {
  ChatConnection,
  NotificationEventSetting,
  NotificationWay
} from './notificationSettingsTypes'

export const notificationWayNames: Record<NotificationWay, string> = {
  app: 'App',
  email: 'Email',
  push: 'Push',
  slack: 'Slack',
  mattermost: 'Mattermost',
  msTeams: 'Microsoft Teams'
}

const CHAT_WAYS: readonly NotificationWay[] = ['slack', 'mattermost', 'msTeams']

/** A column per way some event can be sent: the chat tools the user connected, and push when the server can send it */
export const getNotificationWays = (
  connections: readonly ChatConnection[],
  eventSettings: readonly NotificationEventSetting[]
) => {
  const connectedChatWays = CHAT_WAYS.filter((way) =>
    connections.some(({service}) => service === way)
  )
  const ways: NotificationWay[] = ['app', 'email', 'push', ...connectedChatWays]
  return ways.filter((way) =>
    eventSettings.some(({deliverableWays}) => deliverableWays.includes(way))
  )
}

export const isChatWay = (way: NotificationWay) => CHAT_WAYS.includes(way)
