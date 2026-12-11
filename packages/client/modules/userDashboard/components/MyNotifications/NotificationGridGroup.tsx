import type {ReactNode} from 'react'
import {cn} from '../../../../ui/cn'
import NotificationWayCell from './NotificationWayCell'
import {notificationEventCopy} from './notificationEvents'
import type {
  NotificationEvent,
  NotificationEventSetting,
  NotificationWay
} from './notificationSettingsTypes'

interface Props {
  label: string
  note: string | null
  headers?: ReactNode
  hasHeaderStatus?: boolean
  eventSettings: readonly NotificationEventSetting[]
  ways: readonly NotificationWay[]
  isDisabled: boolean
  onToggle: (event: NotificationEvent, way: NotificationWay) => void
}

const NotificationGridGroup = (props: Props) => {
  const {label, note, headers, hasHeaderStatus, eventSettings, ways, isDisabled, onToggle} = props
  return (
    <div className='border-hairline border-t first:border-t-0'>
      <div className='py-2 pr-2 pl-4 sm:pr-3'>
        <div className={cn('flex min-h-5', hasHeaderStatus ? 'items-start' : 'items-center')}>
          <h3
            className={cn(
              'm-0 min-w-0 flex-1 truncate font-semibold text-fg-secondary text-xs uppercase leading-4 tracking-[0.04em]',
              hasHeaderStatus && 'py-2'
            )}
          >
            {label}
          </h3>
          {headers}
        </div>
        {note && <p className='m-0 pt-0.5 text-[13px] text-fg-secondary leading-[18px]'>{note}</p>}
      </div>
      {eventSettings.map((eventSetting) => (
        <div
          key={eventSetting.event}
          className='flex min-h-10 items-center border-hairline border-t py-1 pr-2 pl-4 sm:pr-3'
        >
          <span className='min-w-0 flex-1 py-1 pr-2 text-base leading-[22px] sm:text-sm sm:leading-5'>
            {notificationEventCopy[eventSetting.event].label}
          </span>
          {ways.map((way) => (
            <NotificationWayCell
              key={way}
              eventSetting={eventSetting}
              way={way}
              isDisabled={isDisabled}
              onToggle={() => onToggle(eventSetting.event, way)}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

export default NotificationGridGroup
