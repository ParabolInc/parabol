import type {ReactNode} from 'react'
import {cn} from '../../../../ui/cn'
import focusOutlineClassName from '../../../../ui/focusOutlineClassName'
import {notificationColumnClassName, notificationWideColumnClassName} from './NotificationWayCell'
import NotificationWayIcon from './NotificationWayIcon'
import type {NotificationWay} from './notificationSettingsTypes'
import {notificationWayNames} from './notificationWays'

interface Props {
  way: NotificationWay
  isDisabled: boolean
  status?: ReactNode
  onToggle: () => void
}

const headerNames: Record<NotificationWay, string> = {...notificationWayNames, msTeams: 'Teams'}

const NotificationGridHeader = ({way, isDisabled, status, onToggle}: Props) => {
  const name = notificationWayNames[way]
  return (
    <div
      className={cn(
        notificationColumnClassName,
        'flex-col items-center',
        (way === 'mattermost' || way === 'msTeams') && notificationWideColumnClassName
      )}
    >
      <button
        type='button'
        aria-label={`Every ${name} notification`}
        title={`Turn every ${name} notification on or off`}
        disabled={isDisabled}
        onClick={onToggle}
        className={cn(
          'flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent px-1.5 py-1 font-semibold text-fg-primary text-xs leading-4 hover:bg-surface-hover disabled:cursor-default',
          focusOutlineClassName
        )}
      >
        <NotificationWayIcon way={way} isOn className='text-[20px] sm:hidden' />
        <span className='hidden whitespace-nowrap sm:inline'>{headerNames[way]}</span>
      </button>
      {status}
    </div>
  )
}

export default NotificationGridHeader
