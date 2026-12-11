import {useState} from 'react'
import useSetNotificationWayMutation from '../../../../mutations/useSetNotificationWayMutation'
import NotificationGrid from './NotificationGrid'
import {setEventsWithWay} from './notificationEventWays'
import type {
  NotificationEvent,
  NotificationEventSetting,
  NotificationWay
} from './notificationSettingsTypes'
import PushColumnStatus from './PushColumnStatus'
import usePushSubscription from './usePushSubscription'

interface Props {
  eventSettings: readonly NotificationEventSetting[]
  ways: readonly NotificationWay[]
  pushSubscriptionEndpoints: readonly string[]
}

type PendingEvents = Partial<Record<NotificationWay, NotificationEvent[]>>

const AllTeamsNotificationGrid = ({eventSettings, ways, pushSubscriptionEndpoints}: Props) => {
  const [setNotificationWay] = useSetNotificationWayMutation()
  const [pendingEvents, setPendingEvents] = useState<PendingEvents>({})
  const {pushState, turnOn, isTurningOn} = usePushSubscription(pushSubscriptionEndpoints)
  const shownEventSettings = Object.entries(pendingEvents).reduce(
    (settings, [way, events]) => setEventsWithWay(settings, way as NotificationWay, events),
    [...eventSettings]
  )
  const changeWay = (way: NotificationWay, events: NotificationEvent[]) => {
    const settle = () => setPendingEvents(({[way]: _settledEvents, ...otherWays}) => otherWays)
    setPendingEvents({...pendingEvents, [way]: events})
    setNotificationWay({variables: {way, events}}, {onSuccess: settle, onFailure: settle})
  }
  return (
    <NotificationGrid
      eventSettings={shownEventSettings}
      ways={ways}
      pushStatus={
        <PushColumnStatus pushState={pushState} isTurningOn={isTurningOn} onTurnOn={turnOn} />
      }
      onWayChange={changeWay}
    />
  )
}

export default AllTeamsNotificationGrid
