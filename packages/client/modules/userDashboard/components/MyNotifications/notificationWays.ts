import type {ChatConnection, NotificationWay} from './notificationSettingsTypes'

export const notificationWayNames: Record<NotificationWay, string> = {
  app: 'App',
  email: 'Email',
  push: 'Push',
  slack: 'Slack',
  mattermost: 'Mattermost',
  msTeams: 'Microsoft Teams'
}

const CHAT_WAYS: readonly NotificationWay[] = ['slack', 'mattermost', 'msTeams']

export const getNotificationWays = (connections: readonly ChatConnection[]) => {
  const connectedChatWays = CHAT_WAYS.filter((way) =>
    connections.some(({service}) => service === way)
  )
  const ways: NotificationWay[] = ['app', 'email', 'push', ...connectedChatWays]
  return ways
}

export const isChatWay = (way: NotificationWay) => CHAT_WAYS.includes(way)
