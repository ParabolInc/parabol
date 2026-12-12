import type {SlackChannel, SlackChannelsFailure} from '../../../../utils/fetchSlackChannels'
import type {ChatConnection, NotificationChannel} from './notificationSettingsTypes'

export interface ChatChannelOption {
  key: string
  service: NotificationChannel['service']
  connectionId: string
  channelId: string | null
  channelName: string | null
  label: string
}

export interface ChatChannels {
  optionsByConnectionId: Record<string, ChatChannelOption[]>
  /** Each Slack workspace whose channels could not be listed, and why */
  failuresByConnectionId: Record<string, SlackChannelsFailure>
  /** Lists every workspace's channels again, e.g. once one is reconnected */
  reload: () => void
}

type ChannelPlace = Pick<NotificationChannel, 'service' | 'connectionId' | 'channelId'>

export const getChatChannelKey = ({service, connectionId, channelId}: ChannelPlace) =>
  `${service}:${connectionId}:${channelId ?? ''}`

export const getConnectionOptions = (
  connection: ChatConnection,
  slackChannels: readonly SlackChannel[]
) => {
  const {service, connectionId, name, slackUserId} = connection
  const toOption = (channelId: string | null, channelName: string | null, label: string) => ({
    key: getChatChannelKey({service, connectionId, channelId}),
    service,
    connectionId,
    channelId,
    channelName,
    label
  })
  if (service !== 'slack') return [toOption(null, null, name)]
  const directMessage = slackUserId ? [toOption(slackUserId, null, 'Direct message')] : []
  return [
    ...directMessage,
    ...slackChannels.map((channel) => toOption(channel.id, channel.name, `#${channel.name}`))
  ]
}

/** A saved channel's name: as its chat tool lists it now, else as it was saved */
export const getChatChannelLabel = (channel: NotificationChannel, chatChannels: ChatChannels) => {
  const {service, connectionId, connectionName, channelId, channelName} = channel
  if (service !== 'slack') return connectionName
  const key = getChatChannelKey(channel)
  const listedOption = chatChannels.optionsByConnectionId[connectionId]?.find(
    (option) => option.key === key
  )
  if (listedOption) return listedOption.label
  if (channelName) return `#${channelName}`
  return channelId?.startsWith('D') || channelId?.startsWith('U')
    ? 'Direct message'
    : 'Slack channel'
}
