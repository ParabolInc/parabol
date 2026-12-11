import getKysely from '../postgres/getKysely'
import type {NotificationEvent, NotificationWay} from './notificationEventWays'
import setNotificationWay from './setNotificationWay'

/** For a switch that has no team, such as the summary email: it changes the choice for all teams and for each team with its own */
const setNotificationWayOnEveryTeam = async (
  userId: string,
  event: NotificationEvent,
  way: NotificationWay,
  isOn: boolean
) => {
  const teamPreferences = await getKysely()
    .selectFrom('NotificationPreference')
    .select('teamId')
    .where('userId', '=', userId)
    .where('event', '=', event)
    .where('teamId', 'is not', null)
    .execute()
  await setNotificationWay({userId, teamId: null, event, way, isOn})
  for (const {teamId} of teamPreferences) {
    await setNotificationWay({userId, teamId, event, way, isOn})
  }
}

export default setNotificationWayOnEveryTeam
