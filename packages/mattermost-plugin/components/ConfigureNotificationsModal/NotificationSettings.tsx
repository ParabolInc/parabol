import graphql from 'babel-plugin-relay/macro'
import type {
  NotificationEventEnum,
  NotificationSettings_service$key
} from 'parabol-client/__generated__/NotificationSettings_service.graphql'
import type {NotificationSettingsMutation} from 'parabol-client/__generated__/NotificationSettingsMutation.graphql'
import Toggle from 'parabol-client/components/Toggle/Toggle'
import {notificationEventCopy} from 'parabol-client/modules/userDashboard/components/MyNotifications/notificationEvents'
import {useFragment, useMutation} from 'react-relay'
import type {RecordSourceSelectorProxy} from 'relay-runtime'

const MATTERMOST_EVENTS: readonly NotificationEventEnum[] = [
  'meetingStart',
  'meetingEnd',
  'MEETING_STAGE_TIME_LIMIT_START',
  'MEETING_STAGE_TIME_LIMIT_END',
  'TEAM_HEALTH_RESPONSE_DUE'
]

interface Props {
  serviceRef: NotificationSettings_service$key
  teamId: string
}

const NotificationSettings = (props: Props) => {
  const {serviceRef, teamId} = props
  const service = useFragment(
    graphql`
      fragment NotificationSettings_service on MattermostIntegrationService {
        id
        notificationEvents
      }
    `,
    serviceRef
  )
  const {id: serviceId, notificationEvents} = service

  const [setNotificationWay, isUpdating] = useMutation<NotificationSettingsMutation>(graphql`
    mutation NotificationSettingsMutation(
      $event: NotificationEventEnum!
      $isOn: Boolean!
      $teamId: ID!
    ) {
      setNotificationWay(way: mattermost, event: $event, isOn: $isOn, teamId: $teamId) {
        user {
          id
        }
      }
    }
  `)
  const toggleEvent = (event: NotificationEventEnum, isOn: boolean) => {
    if (isUpdating) return
    const nextEvents = isOn
      ? [...notificationEvents, event]
      : notificationEvents.filter((onEvent) => onEvent !== event)
    const setServiceEvents = (store: RecordSourceSelectorProxy) => {
      store.get(serviceId)?.setValue(nextEvents, 'notificationEvents')
    }
    setNotificationWay({
      variables: {event, isOn, teamId},
      optimisticUpdater: setServiceEvents,
      updater: setServiceEvents
    })
  }

  return (
    <div className='px-1'>
      <p>These are your own settings, so they only change what your link to this channel posts.</p>
      {MATTERMOST_EVENTS.map((event) => {
        const isOn = notificationEvents.includes(event)
        return (
          <div key={event} className='flex items-center py-2'>
            <div className='mr-4 w-full'>{notificationEventCopy[event].label}</div>
            <Toggle active={isOn} onClick={() => toggleEvent(event, !isOn)} />
          </div>
        )
      })}
    </div>
  )
}

export default NotificationSettings
