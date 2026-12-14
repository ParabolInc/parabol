import {type ChatChannels, getChatChannelLabel, isWebhookService} from './chatChannelOptions'
import NotificationWayIcon from './NotificationWayIcon'
import type {NotificationChannel} from './notificationSettingsTypes'

interface Props {
  channels: readonly NotificationChannel[]
  chatChannels: ChatChannels
  suffix?: string
  showsConnection: boolean
  emptyLabel: string
}

const NotificationChannelLabel = (props: Props) => {
  const {channels, chatChannels, suffix, showsConnection, emptyLabel} = props
  if (channels.length === 0) return <span className='text-fg-secondary'>{emptyLabel}</span>
  return (
    <span className='flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1'>
      {channels.map((channel) => (
        <span key={channel.id} className='flex min-w-0 items-center gap-1.5'>
          <NotificationWayIcon way={channel.service} isOn className='text-[16px]' />
          <span className='truncate'>{getChatChannelLabel(channel, chatChannels)}</span>
          {(suffix || (showsConnection && !isWebhookService(channel.service))) && (
            <span className='whitespace-nowrap text-[13px] text-fg-secondary'>
              · {suffix ?? channel.connectionName}
            </span>
          )}
        </span>
      ))}
    </span>
  )
}

export default NotificationChannelLabel
