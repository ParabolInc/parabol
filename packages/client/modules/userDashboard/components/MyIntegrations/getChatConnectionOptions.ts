import type {IntegrationOption} from './IntegrationOptionsMenu'
import type {ChatConnection} from './integrationLoginTypes'

interface ChatConnectionActions {
  /** Absent for a tool Parabol can't sign in to, such as a channel the Mattermost plugin linked */
  onReconnect?: (connection: ChatConnection) => void
  onChangeWebhookUrl: (connection: ChatConnection) => void
  onDisconnect: (connection: ChatConnection) => void
}

/** What can be done to one connection: a Slack workspace is signed into again, a webhook is pointed elsewhere */
const getChatConnectionOptions = (
  connection: ChatConnection,
  {onReconnect, onChangeWebhookUrl, onDisconnect}: ChatConnectionActions
): IntegrationOption[] => [
  ...(connection.provider
    ? [{label: 'Change webhook URL', onSelect: () => onChangeWebhookUrl(connection)}]
    : onReconnect
      ? [{label: 'Reconnect', onSelect: () => onReconnect(connection)}]
      : []),
  {label: 'Disconnect', onSelect: () => onDisconnect(connection)}
]

export default getChatConnectionOptions
