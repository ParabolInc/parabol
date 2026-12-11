import notificationEventWays, {
  type NotificationEvent,
  type NotificationWay
} from './notificationEventWays'

export interface NotificationPreferenceWays {
  userId: string
  teamId: string | null
  event: NotificationEvent
  ways: NotificationWay[]
}

/** A team's choice replaces the user's choice for all teams, which replaces the default */
const resolveNotificationWays = (
  preferences: readonly NotificationPreferenceWays[],
  userId: string,
  teamId: string | null,
  event: NotificationEvent
): readonly NotificationWay[] => {
  const eventPreferences = preferences.filter(
    (preference) => preference.userId === userId && preference.event === event
  )
  const teamPreference =
    teamId && eventPreferences.find((preference) => preference.teamId === teamId)
  const allTeamsPreference = eventPreferences.find((preference) => preference.teamId === null)
  return (teamPreference || allTeamsPreference)?.ways ?? notificationEventWays[event].defaultWays
}

export default resolveNotificationWays
