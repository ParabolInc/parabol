import {cn} from '../../../../ui/cn'
import focusOutlineClassName from '../../../../ui/focusOutlineClassName'
import NotificationWayIcon from './NotificationWayIcon'
import {notificationEventCopy} from './notificationEvents'
import type {NotificationEventSetting, NotificationWay} from './notificationSettingsTypes'
import {notificationWayNames} from './notificationWays'

interface Props {
  eventSetting: NotificationEventSetting
  way: NotificationWay
  isDisabled: boolean
  onToggle: () => void
}

export const notificationColumnClassName = 'flex w-10 shrink-0 justify-center sm:w-12'
export const notificationWideColumnClassName = 'sm:w-[84px]'

const NotificationWayCell = ({eventSetting, way, isDisabled, onToggle}: Props) => {
  const {event, ways, deliverableWays} = eventSetting
  const columnClassName = cn(
    notificationColumnClassName,
    (way === 'mattermost' || way === 'msTeams') && notificationWideColumnClassName
  )
  if (!deliverableWays.includes(way)) return <div className={columnClassName} />
  const isOn = ways.includes(way)
  const label = `${notificationWayNames[way]} ${notificationEventCopy[event].when}`
  return (
    <div className={columnClassName}>
      <button
        type='button'
        aria-pressed={isOn}
        aria-label={label}
        title={label}
        disabled={isDisabled}
        onClick={onToggle}
        className={cn(
          'flex size-10 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 hover:bg-surface-hover disabled:cursor-default sm:size-8',
          focusOutlineClassName
        )}
      >
        <NotificationWayIcon way={way} isOn={isOn} className='text-[20px] sm:text-[18px]' />
      </button>
    </div>
  )
}

export default NotificationWayCell
