import {useState} from 'react'
import useSetNotificationWayMutation from '../../../../mutations/useSetNotificationWayMutation'
import NotificationGrid from './NotificationGrid'
import {setEventsWithWay} from './notificationEventWays'
import type {
  NotificationEvent,
  NotificationEventSetting,
  NotificationWay
} from './notificationSettingsTypes'

interface Props {
  eventSettings: readonly NotificationEventSetting[]
  ways: readonly NotificationWay[]
}

type PendingEvents = Partial<Record<NotificationWay, NotificationEvent[]>>

const AllTeamsNotificationGrid = ({eventSettings, ways}: Props) => {
  const [setNotificationWay] = useSetNotificationWayMutation()
  const [pendingEvents, setPendingEvents] = useState<PendingEvents>({})
  const shownEventSettings = Object.entries(pendingEvents).reduce(
    (settings, [way, events]) => setEventsWithWay(settings, way as NotificationWay, events),
    [...eventSettings]
  )
  const changeWay = (way: NotificationWay, events: NotificationEvent[]) => {
    const settle = () => setPendingEvents(({[way]: _settledEvents, ...otherWays}) => otherWays)
    setPendingEvents({...pendingEvents, [way]: events})
    setNotificationWay({variables: {way, events}}, {onSuccess: settle, onFailure: settle})
  }
  return <NotificationGrid eventSettings={shownEventSettings} ways={ways} onWayChange={changeWay} />
}

export default AllTeamsNotificationGrid
