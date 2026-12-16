import {notificationEventCopy} from './notificationEvents'
import type {
  NotificationEventSetting,
  TeamNotificationPreference
} from './notificationSettingsTypes'

const hasSameWays = (a: NotificationEventSetting, b: NotificationEventSetting | undefined) =>
  !!b && a.ways.length === b.ways.length && a.ways.every((way) => b.ways.includes(way))

export const getDifferingEventSettings = (
  teamEventSettings: readonly NotificationEventSetting[] | null | undefined,
  allTeamsEventSettings: readonly NotificationEventSetting[]
) =>
  (teamEventSettings ?? []).filter(
    (teamSetting) =>
      !hasSameWays(
        teamSetting,
        allTeamsEventSettings.find(({event}) => event === teamSetting.event)
      )
  )

const getTeamNotificationSummary = (
  teamPreference: TeamNotificationPreference,
  allTeamsEventSettings: readonly NotificationEventSetting[]
) => {
  if (teamPreference.isMuted) return 'Muted'
  const differingEvents = getDifferingEventSettings(teamPreference.events, allTeamsEventSettings)
  if (differingEvents.length === 0) return 'Same as all teams'
  return `Different: ${differingEvents.map(({event}) => notificationEventCopy[event].summary).join(', ')}`
}

export default getTeamNotificationSummary
