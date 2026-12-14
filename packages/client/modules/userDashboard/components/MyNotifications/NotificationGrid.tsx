import {type ReactNode, useState} from 'react'
import getChatDestinationNotes from './getChatDestinationNotes'
import NotificationGridGroup from './NotificationGridGroup'
import NotificationGridHeader from './NotificationGridHeader'
import {TEAM_NOTIFICATION_EVENTS} from './notificationEvents'
import {getEventsWithWay} from './notificationEventWays'
import type {
  NotificationEvent,
  NotificationEventSetting,
  NotificationWay
} from './notificationSettingsTypes'
import {isChatWay} from './notificationWays'

interface Props {
  eventSettings: readonly NotificationEventSetting[]
  ways: readonly NotificationWay[]
  isDisabled?: boolean
  hidesChatNotes?: boolean
  pushStatus?: ReactNode
  onWayChange: (way: NotificationWay, events: NotificationEvent[]) => void
}

const NotificationGrid = (props: Props) => {
  const {eventSettings, ways, isDisabled = false, hidesChatNotes, pushStatus, onWayChange} = props
  const [eventsBeforeColumnOff, setEventsBeforeColumnOff] = useState<
    Partial<Record<NotificationWay, NotificationEvent[]>>
  >({})
  const eventsWith = (way: NotificationWay) => getEventsWithWay(eventSettings, way)
  const toggleCell = (event: NotificationEvent, way: NotificationWay) => {
    const eventsOn = eventsWith(way)
    const nextEvents = eventsOn.includes(event)
      ? eventsOn.filter((eventOn) => eventOn !== event)
      : [...eventsOn, event]
    onWayChange(way, nextEvents)
  }
  const toggleColumn = (way: NotificationWay) => {
    const eventsOn = eventsWith(way)
    if (eventsOn.length > 0) {
      setEventsBeforeColumnOff({...eventsBeforeColumnOff, [way]: eventsOn})
      onWayChange(way, [])
      return
    }
    const deliverableEvents = eventSettings
      .filter((setting) => setting.deliverableWays.includes(way))
      .map(({event}) => event)
    onWayChange(way, eventsBeforeColumnOff[way] ?? deliverableEvents)
  }
  const notes = getChatDestinationNotes(hidesChatNotes ? [] : ways.filter(isChatWay))
  const isTeamEvent = ({event}: NotificationEventSetting) =>
    TEAM_NOTIFICATION_EVENTS.includes(event)
  const groupProps = {ways, isDisabled, onToggle: toggleCell}
  return (
    <div className='rounded-lg border border-hairline bg-surface-card'>
      <NotificationGridGroup
        label='Meetings'
        note={notes.meetings}
        eventSettings={eventSettings.filter(isTeamEvent)}
        headers={ways.map((way) => (
          <NotificationGridHeader
            key={way}
            way={way}
            isDisabled={isDisabled}
            status={way === 'push' ? pushStatus : undefined}
            onToggle={() => toggleColumn(way)}
          />
        ))}
        hasHeaderStatus={!!pushStatus && ways.includes('push')}
        {...groupProps}
      />
      <NotificationGridGroup
        label='About you'
        note={notes.aboutYou}
        eventSettings={eventSettings.filter((setting) => !isTeamEvent(setting))}
        {...groupProps}
      />
    </div>
  )
}

export default NotificationGrid
