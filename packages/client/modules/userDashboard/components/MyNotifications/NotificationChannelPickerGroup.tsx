import type {SlackChannelsFailure} from '../../../../utils/fetchSlackChannels'
import type {ChatChannelOption} from './chatChannelOptions'
import NotificationChannelFailure from './NotificationChannelFailure'
import NotificationChannelPickerItem from './NotificationChannelPickerItem'
import NotificationWayIcon from './NotificationWayIcon'
import type {ChatConnection} from './notificationSettingsTypes'

interface Props {
  connection: ChatConnection
  options: readonly ChatChannelOption[]
  showsName: boolean
  failure: SlackChannelsFailure | undefined
  onReload: () => void
}

const NotificationChannelPickerGroup = (props: Props) => {
  const {connection, options, showsName, failure, onReload} = props
  return (
    <>
      {showsName && connection.service === 'slack' && (
        <div className='flex items-center gap-1.5 px-2 pt-3 pb-1 font-semibold text-[13px] text-fg-secondary'>
          <NotificationWayIcon way='slack' isOn className='text-[14px]' />
          {connection.name}
        </div>
      )}
      {failure && (
        <NotificationChannelFailure
          workspaceName={connection.name}
          failure={failure}
          onReload={onReload}
        />
      )}
      {options.map((option) => (
        <NotificationChannelPickerItem key={option.key} value={option.key}>
          {option.service !== 'slack' && (
            <NotificationWayIcon
              way={option.service}
              isOn
              className='mr-1.5 align-[-2px] text-[14px]'
            />
          )}
          {option.label}
        </NotificationChannelPickerItem>
      ))}
    </>
  )
}

export default NotificationChannelPickerGroup
