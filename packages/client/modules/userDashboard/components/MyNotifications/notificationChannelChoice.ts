import {
  type ChatChannelOption,
  type ChatChannels,
  getChatChannelKey,
  getChatChannelLabel
} from './chatChannelOptions'
import type {NotificationChannel} from './notificationSettingsTypes'

/** The saved channels as picker options, so a choice stays visible when its chat tool can't list it */
export const getSavedChannelOptions = (
  channels: readonly NotificationChannel[],
  chatChannels: ChatChannels
): ChatChannelOption[] =>
  channels
    .toSorted((a, b) => Number(b.service === 'slack') - Number(a.service === 'slack'))
    .map((channel) => ({
      key: getChatChannelKey(channel),
      service: channel.service,
      connectionId: channel.connectionId,
      channelId: channel.channelId ?? null,
      channelName: channel.channelName ?? null,
      label: getChatChannelLabel(channel, chatChannels)
    }))

/** What setNotificationChannel takes for a picker value: 'default', 'none' or an option's key */
export const getChannelChoiceVariables = (
  choice: string,
  options: readonly ChatChannelOption[]
) => {
  const option = options.find(({key}) => key === choice)
  if (!option) return {hasNoChannel: choice === 'none'}
  const {service, connectionId, channelId, channelName} = option
  return {channel: {service, connectionId, channelId, channelName}}
}
