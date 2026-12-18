import type {
  ChatChannel,
  ChatChannelsFailure
} from '../../../../integrations/platform/ClientIntegrationDefinition'
import {
  getNotifierClientIntegration,
  type NotifierClientIntegration
} from '../../../../integrations/platform/registry'
import type {
  ChatConnection,
  ChatLoginProvider,
  NotificationChannel
} from './notificationSettingsTypes'

export interface ChatChannelOption {
  key: string
  service: NotificationChannel['service']
  connectionId: string
  channelId: string | null
  channelName: string | null
  label: string
}

/** A chat tool that signs in, with what it signs in with */
export interface ChatLoginTool {
  definition: NotifierClientIntegration
  provider: ChatLoginProvider
}

export interface ChatChannels {
  optionsByConnectionId: Record<string, ChatChannelOption[]>
  /** Each connection whose channels could not be listed, and why */
  failuresByConnectionId: Record<string, ChatChannelsFailure>
  /** The chat tools the viewer can sign in to from here */
  loginTools: readonly ChatLoginTool[]
  /** Lists every connection's channels again, e.g. once one is reconnected */
  reload: () => void
}

type ChannelPlace = Pick<NotificationChannel, 'service' | 'connectionId' | 'channelId'>

export const getChatChannelKey = ({service, connectionId, channelId}: ChannelPlace) =>
  `${service}:${connectionId}:${channelId ?? ''}`

/** A webhook only posts to the channel it was made for, so it has none to list or choose. Nor has a channel the Mattermost plugin linked */
export const isWebhookService = (service: string) =>
  !!getNotifierClientIntegration(service)?.capabilities.notify.webhook

export const getConnectionOptions = (
  connection: ChatConnection,
  listedChannels: readonly ChatChannel[]
) => {
  const {service, connectionId, name, accountId, directChannelId} = connection
  const toOption = (channelId: string | null, channelName: string | null, label: string) => ({
    key: getChatChannelKey({service, connectionId, channelId}),
    service,
    connectionId,
    channelId,
    channelName,
    label
  })
  // a webhook has no account, and a channel the plugin linked is its own account
  if (isWebhookService(service)) return [toOption(accountId ?? null, null, name)]
  const directMessage = directChannelId ? [toOption(directChannelId, null, 'Direct message')] : []
  return [
    ...directMessage,
    ...listedChannels.map((channel) => toOption(channel.id, channel.name, `#${channel.name}`))
  ]
}

/** A saved channel's name: as its chat tool lists it now, else as it was saved */
export const getChatChannelLabel = (channel: NotificationChannel, chatChannels: ChatChannels) => {
  const {service, connectionId, connectionName, channelId, channelName} = channel
  if (isWebhookService(service)) return connectionName
  const key = getChatChannelKey(channel)
  const listedOption = chatChannels.optionsByConnectionId[connectionId]?.find(
    (option) => option.key === key
  )
  if (listedOption) return listedOption.label
  if (channelName) return `#${channelName}`
  const definition = getNotifierClientIntegration(service)
  return channelId && definition?.capabilities.notify.isDirectChannel?.(channelId)
    ? 'Direct message'
    : `${definition?.title ?? 'Chat'} channel`
}
