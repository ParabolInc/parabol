import type {ChatChannelOption} from './chatChannelOptions'
import NotificationChannelPickerItem from './NotificationChannelPickerItem'
import NotificationWayIcon from './NotificationWayIcon'
import type {ChatConnection} from './notificationSettingsTypes'

interface Props {
  connection: ChatConnection
  options: readonly ChatChannelOption[]
  showsName: boolean
  isUnreachable: boolean
}

const NotificationChannelPickerGroup = ({connection, options, showsName, isUnreachable}: Props) => (
  <>
    {showsName && connection.service === 'slack' && (
      <div className='flex items-center gap-1.5 px-2 pt-3 pb-1 font-semibold text-[13px] text-fg-secondary'>
        <NotificationWayIcon way='slack' isOn className='text-[14px]' />
        {connection.name}
      </div>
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
    {isUnreachable && (
      <p className='m-0 px-2 py-1.5 text-[13px] text-fg-secondary'>
        The channels of {connection.name} could not be loaded.
      </p>
    )}
  </>
)

export default NotificationChannelPickerGroup
