import {useState} from 'react'
import useSetNotificationChannelMutation from '../../../../mutations/useSetNotificationChannelMutation'
import useSetNotificationWayMutation from '../../../../mutations/useSetNotificationWayMutation'
import useUpdateTeamNotificationPreferenceMutation from '../../../../mutations/useUpdateTeamNotificationPreferenceMutation'
import type {NotificationEvent, NotificationWay} from './notificationSettingsTypes'

interface TeamNotificationChanges {
  teamId: string
  /** Absent when the team's channel stays as it is */
  channelVariables?: {
    channel?: {service: NotificationWay; connectionId: string; channelId: string | null}
    hasNoChannel?: boolean
  }
  dropsOwnChoices: boolean
  eventsByChangedWay: Partial<Record<NotificationWay, NotificationEvent[]>>
}

type Handlers = {onSuccess?: () => void; onFailure?: () => void}

const untilSettled = (commit: (handlers: Handlers) => void) =>
  new Promise<boolean>((resolve) =>
    commit({onSuccess: () => resolve(true), onFailure: () => resolve(false)})
  )

/** Saves a team's dialog one mutation after another, stopping at the first that fails */
const useSaveTeamNotifications = () => {
  const [setNotificationChannel] = useSetNotificationChannelMutation()
  const [setNotificationWay] = useSetNotificationWayMutation()
  const [updateTeamPreference] = useUpdateTeamNotificationPreferenceMutation()
  const [isSaving, setIsSaving] = useState(false)
  const save = async (changes: TeamNotificationChanges, onSaved: () => void) => {
    const {teamId, channelVariables, dropsOwnChoices, eventsByChangedWay} = changes
    const changedWays = Object.entries(eventsByChangedWay) as [
      NotificationWay,
      NotificationEvent[]
    ][]
    const steps = [
      channelVariables &&
        ((handlers: Handlers) =>
          setNotificationChannel({variables: {teamId, ...channelVariables}}, handlers)),
      dropsOwnChoices &&
        ((handlers: Handlers) =>
          updateTeamPreference({variables: {teamId, followsAllTeams: true}}, handlers)),
      ...changedWays.map(
        ([way, events]) =>
          (handlers: Handlers) =>
            setNotificationWay({variables: {way, events, teamId}}, handlers)
      )
    ].filter((step) => !!step)
    setIsSaving(true)
    for (const step of steps) {
      if (!(await untilSettled(step))) return setIsSaving(false)
    }
    onSaved()
  }
  return [save, isSaving] as const
}

export default useSaveTeamNotifications
